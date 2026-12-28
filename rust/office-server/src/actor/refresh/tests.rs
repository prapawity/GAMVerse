use super::*;
use crate::{
    line,
    room_tests::{account, join, opening, room_from_map},
};
use deadpool_postgres::{Manager, Pool, Runtime};
use office_server::{protocol::decode_server, world::TICK_INTERVAL_MS};
use serde_json::Value;
use tokio_postgres::{Config, NoTls};

fn commands(room: &Room) -> Commands {
    let pool = Pool::builder(Manager::new(Config::new(), NoTls)).max_size(1).runtime(Runtime::Tokio1).build().unwrap();
    Commands::new(pool, room.office)
}
fn fixture() -> Value {
    let mut data: Value = serde_json::from_str(include_str!("../../../tests/finished-map.json")).unwrap();
    {
        let zone = &mut data["zones"][0];
        zone["kind"] = "private".into();
        zone["ownerUsername"] = "alice".into();
    }
    data["map"]["config"]["layout"]["zones"] = data["zones"].clone();
    data
}
fn prepare(room: &Room, mut value: Value) -> Option<map::Update> {
    value["map"]["revision"] = json!(room.map.sequence + 1);
    let (public, geometry) = map::parse(room.office, value)?;
    let mut update = map::Update::prepare(&room.map, public, geometry)?;
    if update.needs_plan() {
        update.prepared = update.prepared.plan(room.world.map_occupants());
    }
    Some(update)
}
fn events(rx: &mut line::Receiver) -> Vec<Value> {
    std::iter::from_fn(|| rx.packets.try_recv().ok()).filter_map(|packet| decode_server(&packet.bytes)).collect()
}
#[test]
fn burst_waiters_only_finish_on_their_own_read_and_a_failure_retries() {
    let mut refresh = Refresh::default();
    let (first, mut r) = oneshot::channel();
    refresh.request(first);
    let running = refresh.start();
    let mut burst = vec![];
    for _ in 0..20 {
        let (tx, rx) = oneshot::channel();
        refresh.request(tx);
        burst.push(rx);
    }
    for reply in running {
        reply.send(false).unwrap();
    }
    refresh.failed(100);
    assert!(!r.try_recv().unwrap());
    assert!(refresh.ready(101));
    assert!(burst.iter_mut().all(|r| r.try_recv().is_err()));
    for reply in refresh.start() {
        reply.send(true).unwrap();
    }
    assert!(burst.iter_mut().all(|r| r.try_recv() == Ok(true)));
    assert!(!refresh.ready(9_000));
    refresh.failed(10_000);
    assert!(!refresh.ready(12_999));
    assert!(refresh.ready(13_000));
    assert!(refresh.start().is_empty());
    refresh.applied();
    assert!(!refresh.ready(25_000));
}

#[tokio::test]
async fn failed_and_old_exports_leave_the_last_revision_and_a_retry_notifies_only_affected_owners() {
    let mut data = fixture();
    let (mut room, mut records) = room_from_map(data.clone());
    let mut cmds = commands(&room);
    let mut assignment = Assignment::default();
    let registry = Registry::default();
    room.capacity = 3;
    let mut lines = vec![];
    for user in ["alice", "bob", "eve"] {
        let (_, rx, _, _) = join(&mut room, user);
        lines.push(rx);
        records.try_recv().unwrap();
    }
    for rx in &mut lines {
        events(rx);
    }
    let mut stale = data.clone();
    stale["propsVersion"] = 8.into();
    assert!(prepare(&room, stale).is_none());
    let mut invalid = data.clone();
    invalid["blockers"][0]["width"] = (-50).into();
    assert!(prepare(&room, invalid).is_none());
    assert_eq!(room.map.sequence, 0);
    assert!(lines.iter_mut().all(|rx| events(rx).is_empty()));
    data["desksVersion"] = 4.into();
    data["map"]["desksVersion"] = 11.into();
    data["zones"][0]["ownerUsername"] = "bob".into();
    data["map"]["config"]["layout"]["zones"] = data["zones"].clone();
    let update = prepare(&room, data).unwrap();
    assert!(apply(&mut room, update, &mut cmds, &mut assignment, &registry));
    assert_eq!(room.world.private_owner("studio"), Some("bob"));
    assert_eq!(room.map.sequence, 1);
    for (i, rx) in lines.iter_mut().enumerate() {
        let sent = events(rx);
        let map = sent.iter().position(|v| v["event"] == "office-map" && v["payload"]["revision"] == 1).unwrap();
        let notice = sent.iter().position(|v| v["event"] == "office-desks-changed" && v["payload"]["configVersion"] == 11);
        if i < 2 {
            assert!(notice.is_some_and(|n| n > map));
        } else {
            assert!(notice.is_none());
        }
        assert_eq!(*rx.close.borrow(), None);
    }
}

#[tokio::test]
async fn both_reader_types_receive_small_patches_and_only_legacy_receives_large_ones() {
    for count in [1, 220, 401] {
        let mut data = fixture();
        let (mut room, _records) = room_from_map(data.clone());
        let mut commands = commands(&room);
        let mut lines = vec![];
        for (user, http) in [("legacy", false), ("modern", true)] {
            let (o, rx) = opening(json!({"type":"join","options":{"mapByHttp":http}}), user);
            let line = o.line.id;
            let id = room.enter(o, Some(account(user, Some("user"))), 1, 1).unwrap();
            lines.push((id, line, rx));
        }
        for (_, _, rx) in &mut lines {
            events(rx);
        }
        data["propsVersion"] = 10.into();
        let props = data["map"]["config"]["layout"]["props"].as_array_mut().unwrap();
        for i in 0..count {
            props.push(json!({"id":format!("decor-{i}"),"asset":"garden-decoration","x":0,"z":1,"width":1,"depth":1,"collision":false,"rotation":0}));
        }
        let update = prepare(&room, data).unwrap();
        assert!(apply(&mut room, update, &mut commands, &mut Assignment::default(), &Registry::default()));
        for (i, (id, line, rx)) in lines.iter_mut().enumerate() {
            let expected = match (count, i) {
                (1, _) | (220, 0) => "props-changed",
                (_, 1) => "map-revision",
                _ => "office-map",
            };
            assert!(events(rx).iter().any(|v| v["event"] == expected && v["payload"]["revision"] == 1));
            room.input(crate::room::Input { session: id.clone(), line_id: *line, frame: json!({"event":"request-office-map","payload":null}) }, 40);
            let full = events(rx);
            assert_eq!(full[0]["event"], "office-map");
            assert_eq!(full[0]["payload"]["revision"], 1);
            assert_eq!(full[0]["payload"]["config"]["layout"]["props"].as_array().unwrap().len(), count + 1);
        }
    }
}

#[tokio::test]
async fn legacy_update_changes_the_full_map_and_occupant_label_without_spending_a_revision() {
    let (mut room, _records) = room_from_map(fixture());
    let (o, mut rx) = opening(json!({"type":"join","options":{"lastPosition":{"x":12,"z":0}}}), "alice");
    room.enter(o, Some(account("alice", Some("user"))), 1, 1).unwrap();
    events(&mut rx);
    let change = || map::ZoneUpdate { zone: "studio".into(), name: "New desk".into(), owner: None }.prepare(room.map.clone(), room.world.map.clone()).unwrap();
    let (one, late) = (change(), change());
    assert!(one.apply(&mut room));
    assert!(!late.apply(&mut room));
    let sent = events(&mut rx);
    assert!(sent.iter().any(|v| v["event"] == "media-zone" && v["payload"]["name"] == "New desk"));
    assert!(sent.iter().any(|v| v["event"] == "desk-zone-updated" && v["payload"]["ownerUsername"].is_null()));
    let full = decode_server(&room.map.event).unwrap();
    assert_eq!(full["payload"]["revision"], 0);
    assert_eq!(full["payload"]["config"]["layout"]["zones"][0]["name"], "New desk");
    assert!(!sent.iter().any(|v| v["event"] == "office-map"));
}

/// Full village, all desk owners travelling. Ten live saves alternate a small
/// decoration patch and an exchange of two owners, twice placing a new wall
/// across an occupied spot. Time the actor separately
/// from finished-map parsing, validation and index construction.
#[tokio::test]
#[ignore = "release timing with workspace Node packages installed"]
async fn desk_map_room_ticks() {
    use std::{
        process::Command,
        time::{Duration, Instant},
    };
    const PEOPLE: usize = 140;
    const TICKS: u64 = 100;
    const SAVE_EVERY_TICKS: u64 = 10;
    let output =
        Command::new("node").current_dir("../../packages/shared").args(["--import", "tsx", "../../rust/office-server/tests/travel-map.mjs"]).output().unwrap();
    assert!(output.status.success());
    let mut fixture: Value = serde_json::from_slice(&output.stdout).unwrap();
    let mut data = fixture["map"].take();
    fn owners(zones: &mut Value, swap: bool) {
        for (i, z) in zones.as_array_mut().unwrap().iter_mut().filter(|z| z["kind"] == "private").enumerate() {
            let person = if i < 2 && swap { 1 - i } else { i };
            z["ownerUsername"] = format!("user{person}").into();
        }
    }
    owners(&mut data["zones"], false);
    owners(&mut data["map"]["config"]["layout"]["zones"], false);
    let (mut room, mut records) = room_from_map(data.clone());
    let mut commands = commands(&room);
    let registry = Registry::default();
    let mut assignment = Assignment::default();
    room.capacity = PEOPLE;
    let mut lines = vec![];
    for i in 0..PEOPLE {
        let user = format!("user{i}");
        let (o, rx) = opening(json!({"type":"join","options":{"mapByHttp":true,"lastPosition":fixture["lanes"][i]}}), &user);
        let id = room.enter(o, Some(account(&user, Some("user"))), 1, 1).unwrap();
        lines.push((id, rx));
        while records.try_recv().is_ok() {}
    }
    room.tick(TICK_INTERVAL_MS);
    let zones: Vec<_> = data["zones"].as_array().unwrap().iter().filter(|z| z["kind"] == "private").collect();
    assert_eq!(zones.len(), PEOPLE);
    for ((id, rx), z) in lines.iter_mut().zip(zones) {
        while rx.packets.try_recv().is_ok() {}
        assert!(room.world.begin_desk(
            id,
            z["id"].as_str().unwrap(),
            z["x"].as_f64().unwrap(),
            z["z"].as_f64().unwrap(),
            Some("return".into()),
            TICK_INTERVAL_MS
        ));
    }
    let mut samples = vec![];
    let mut saves = vec![];
    let mut preparation = vec![];
    let mut delivered = 0;
    let mut planned = 0;
    let mut started = 0;
    let start = Instant::now();
    for tick in 1..=TICKS {
        let update = if tick % SAVE_EVERY_TICKS == 0 {
            let before = Instant::now();
            let save = tick / SAVE_EVERY_TICKS;
            if save % 2 == 1 {
                data["propsVersion"] = json!(save.div_ceil(2));
                let props = data["map"]["config"]["layout"]["props"].as_array_mut().unwrap();
                if save == 1 {
                    props.push(json!({"id":"sign","asset":"sign","x":0,"z":1,"rotation":0,"width":1,"depth":1,"collision":false}));
                }
                props.last_mut().unwrap()["x"] = json!(save);
            } else {
                let counter = save / 2;
                data["desksVersion"] = json!(counter);
                if counter.is_multiple_of(2) {
                    let (x, z) = room.world.position(&lines[save as usize].0).unwrap();
                    let wall = json!({"id":format!("live-{save}"),"axis":"vertical","x":x,"z":z,"thickness":0.3,"length":2,"height":2.4});
                    data["map"]["config"]["layout"]["walls"].as_array_mut().unwrap().push(wall);
                    for blocks in ["ghostBlockers", "blockers"] {
                        data[blocks].as_array_mut().unwrap().insert(0, json!({"x":x,"z":z,"width":0.3,"depth":2}));
                    }
                }
                let version = counter / 2 + 1;
                data["configVersion"] = json!(version);
                data["map"]["configVersion"] = json!(version);
                data["map"]["desksVersion"] = json!(counter + version);
                owners(&mut data["zones"], counter % 2 == 1);
                owners(&mut data["map"]["config"]["layout"]["zones"], counter % 2 == 1);
            }
            let prepared = prepare(&room, data.clone()).unwrap();
            planned += usize::from(prepared.needs_plan());
            preparation.push(before.elapsed());
            Some(prepared)
        } else {
            None
        };
        std::thread::sleep((start + Duration::from_millis(tick * TICK_INTERVAL_MS)).saturating_duration_since(Instant::now()));
        let before = Instant::now();
        if let Some(update) = update {
            assert!(apply(&mut room, update, &mut commands, &mut assignment, &registry));
            saves.push(before.elapsed());
        }
        room.tick((tick + 1) * TICK_INTERVAL_MS);
        samples.push(before.elapsed());
        while records.try_recv().is_ok() {}
        for (_, rx) in &mut lines {
            while let Ok(p) = rx.packets.try_recv() {
                if p.bytes[1] != 1 {
                    continue;
                }
                let f = decode_server(&p.bytes).unwrap();
                delivered += usize::from(matches!(f["event"].as_str(), Some("map-revision" | "props-changed")));
                started += usize::from(f["event"] == "auto-move-status" && f["payload"]["status"] == "started");
            }
        }
    }
    assert_eq!(planned, 2);
    assert_eq!(delivered, PEOPLE * 10);
    assert_eq!(room.seats.len(), PEOPLE);
    assert_eq!(started, PEOPLE);
    for (label, mut times) in [("140 desk journeys with 10 saves, room tick", samples), ("Map apply only", saves), ("Map worker preparation", preparation)] {
        times.sort_unstable();
        let mean = times.iter().map(Duration::as_secs_f64).sum::<f64>() * 1000. / times.len() as f64;
        let p99 = times[(times.len() * 99).div_ceil(100) - 1].as_secs_f64() * 1000.;
        println!("{label} (n={}): mean {mean:.3} ms, p99 {p99:.3} ms", times.len());
    }
}

#[tokio::test]
async fn moving_a_meeting_publishes_departure_and_clears_the_conversation_before_the_map() {
    let mut data: Value = serde_json::from_str(include_str!("../../../tests/finished-map.json")).unwrap();
    let (mut room, _activity) = room_from_map(data.clone());
    let mut commands = commands(&room);
    let (o, mut rx) = opening(json!({"type":"join","options":{"lastPosition":{"x":12,"z":0}}}), "alice");
    room.enter(o, Some(account("alice", Some("user"))), 1, 1).unwrap();
    events(&mut rx);
    data["configVersion"] = 8.into();
    data["map"]["configVersion"] = 8.into();
    data["map"]["desksVersion"] = 11.into();
    data["zones"][0]["x"] = 22.into();
    data["map"]["config"]["layout"]["zones"][0]["x"] = 22.into();
    let update = prepare(&room, data).unwrap();
    assert!(update.needs_plan() && room.world.map_plan_current(&update.prepared));
    assert!(apply(&mut room, update, &mut commands, &mut Assignment::default(), &Registry::default()));
    let sent = events(&mut rx);
    let names: Vec<_> =
        sent.iter().filter_map(|v| v["event"].as_str()).filter(|e| matches!(*e, "media-zone" | "conversation-snapshot" | "office-map")).collect();
    assert_eq!(names, ["media-zone", "conversation-snapshot", "office-map"]);
    assert_eq!(sent.iter().find(|v| v["event"] == "conversation-snapshot").unwrap()["payload"]["conversation"], Value::Null);
}

fn wall(mut data: Value, x: f64, z: f64, width: f64, depth: f64) -> Value {
    data["configVersion"] = 8.into();
    data["map"]["configVersion"] = 8.into();
    data["map"]["desksVersion"] = 11.into();
    data["map"]["config"]["layout"]["walls"]
        .as_array_mut()
        .unwrap()
        .push(json!({"id":"new","axis":"vertical","x":x,"z":z,"thickness":width,"length":depth,"height":2.4}));
    for key in ["blockers", "ghostBlockers"] {
        data[key].as_array_mut().unwrap().push(json!({"x":x,"z":z,"width":width,"depth":depth}));
    }
    data
}

#[tokio::test]
async fn a_walker_and_driver_moving_on_every_tick_do_not_starve_a_live_wall() {
    let (controls, mut rx) = tokio::sync::mpsc::channel(1);
    let (inputs, _) = tokio::sync::mpsc::channel(1);
    let handle = crate::actor::Handle { office: uuid::Uuid::new_v4(), id: "live".into(), controls, inputs };
    let caller = tokio::spawn(async move { crate::http::request_refresh(&handle).await });
    let Some(crate::actor::Command::Refresh(reply)) = rx.recv().await else { panic!("missing refresh") };
    // Simulate a successful, slow export. Only the remaining planning
    // attempts can carry us past the ordinary five-second control timeout.
    tokio::time::sleep(crate::config::QUERY_TIMEOUT - std::time::Duration::from_millis(100)).await;
    let mut data = fixture();
    let horse = json!({"id":"horse","vehicleId":"mount-horse","asset":"mount-horse","x":0,"z":-10,"rotation":0,
        "width":0.9,"depth":2.2,"clearanceM":0.25,"collision":true,"drivable":true});
    data["vehicles"] = json!([horse]);
    data["map"]["config"]["layout"]["props"].as_array_mut().unwrap().push(horse);
    let (mut room, _records) = room_from_map(data.clone());
    let mut commands = commands(&room);
    let (a, mut alice, _, _) = join(&mut room, "alice");
    let (o, mut bob) = opening(json!({"type":"join","options":{"lastPosition":{"x":-2,"z":-10}}}), "bob");
    let b = room.enter(o, Some(account("bob", Some("user"))), 1, 1).unwrap();
    room.world.event(&b, "vehicle-interact", &json!({"propId":"horse"}), 1);
    for id in [&a, &b] {
        room.world.event(id, "input", &json!({"x":-1,"z":0}), 1);
    }
    room.tick(50);
    assert!(events(&mut bob).iter().any(|f| f["event"] == "vehicle-interact-status" && f["payload"]["status"] == "entered"));
    events(&mut alice);
    let mut update = prepare(&room, wall(data, -10., 0., 4., 5.)).unwrap();
    let mut tries = Replans::default();
    let mut attempts = 0;
    let last_driver = loop {
        let old = [room.world.position(&a), room.world.position(&b)];
        tokio::time::sleep(std::time::Duration::from_millis(TICK_INTERVAL_MS)).await;
        room.tick(100 + attempts * TICK_INTERVAL_MS);
        for (i, id) in [&a, &b].iter().enumerate() {
            assert!(room.world.position(id).unwrap().0 < old[i].unwrap().0);
        }
        assert!(!room.world.map_plan_current(&update.prepared));
        if !tries.retry(&room, &mut update) {
            break room.world.position(&b);
        }
        attempts += 1;
        assert!(attempts <= 2);
        update.prepared = update.prepared.plan(room.world.map_occupants());
    };
    assert_eq!(attempts, 2);
    assert!(tries.apply(&mut room, update, &mut commands, &mut Assignment::default(), &Registry::default()));
    reply.send(true).unwrap();
    assert_eq!(caller.await.unwrap(), Some(true));
    assert_eq!(room.world.position(&b), last_driver);
    let (x, z) = room.world.position(&a).unwrap();
    assert!((x + 10.).abs() >= 2.25 || z.abs() >= 2.75);
    for rx in [&mut alice, &mut bob] {
        assert_eq!(events(rx).iter().filter(|f| f["event"] == "office-map" && f["payload"]["revision"] == 1).count(), 1);
    }
}

#[tokio::test]
async fn many_blocked_people_get_distinct_destinations_from_the_same_export() {
    let data = fixture();
    let (mut room, mut records) = room_from_map(data.clone());
    room.capacity = 140;
    let mut lines = Vec::new();
    for i in 0..140 {
        let user = format!("walker{i}");
        let (o, rx) = opening(json!({"type":"join","options":{"lastPosition":{"x":-22.+(i%14) as f64*1.2,"z":-20.+(i/14) as f64*1.2}}}), &user);
        let id = room.enter(o, Some(account(&user, Some("user"))), 1, 1).unwrap();
        lines.push((id, rx));
        while records.try_recv().is_ok() {}
        for (_, rx) in &mut lines {
            while rx.packets.try_recv().is_ok() {}
        }
    }
    let update = prepare(&room, wall(data, -14., -14., 18., 14.)).unwrap();
    assert_eq!(update.prepared.relocated(), 140);
    let mut cmds = commands(&room);
    assert!(Replans::default().apply(&mut room, update, &mut cmds, &mut Assignment::default(), &Registry::default()));
    let mut occupied: Vec<(f64, f64)> = Vec::new();
    for (id, _) in &lines {
        let (x, z) = room.world.position(id).unwrap();
        assert!((x + 14.).abs() >= 9.25 || (z + 14.).abs() >= 7.25);
        assert!(occupied.iter().all(|(ox, oz)| (ox - x).hypot(oz - z) >= 0.9));
        occupied.push((x, z));
    }
}

#[tokio::test]
async fn retries_stop_as_soon_as_a_plan_is_current_and_are_bounded_per_export() {
    let data = fixture();
    let (mut room, _records) = room_from_map(data.clone());
    let (a, _rx, _, _) = join(&mut room, "alice");
    let mut update = prepare(&room, wall(data, -10., 0., 3., 3.)).unwrap();
    let mut tries = Replans::default();
    room.world.set_role(&a, "maintainer");
    assert!(tries.retry(&room, &mut update));
    update.prepared = update.prepared.plan(room.world.map_occupants());
    assert!(!tries.retry(&room, &mut update));
    room.world.set_role(&a, "user");
    assert!(tries.retry(&room, &mut update));
    assert!(!tries.retry(&room, &mut update));
    assert!(Replans::default().retry(&room, &mut update));
    let mut cmds = commands(&room);
    assert!(tries.apply(&mut room, update, &mut cmds, &mut Assignment::default(), &Registry::default()));
}
