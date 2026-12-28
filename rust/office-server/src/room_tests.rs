//! Drive the same state transitions as the socket path with an explicit monotonic clock.
use crate::{
    database::{Account, Accounts, Activity},
    line::{self, Line, Receiver},
    map,
    room::{Input, Opening, Room},
};
use office_server::{protocol::decode_server, world::World};
use serde_json::{Value, json};
use tokio::sync::mpsc;
use uuid::Uuid;

pub(crate) fn room() -> (Room, mpsc::Receiver<Activity>) {
    let value: Value = serde_json::from_str(include_str!("../tests/finished-map.json")).unwrap();
    room_from_map(value)
}
pub(crate) fn room_from_map(value: Value) -> (Room, mpsc::Receiver<Activity>) {
    let office = Uuid::try_parse(value["officeId"].as_str().unwrap()).unwrap();
    let (map, geometry) = map::parse(office, value).unwrap();
    let (activity, records) = mpsc::channel(8);
    (
        Room {
            last_tick: None,
            office,
            id: "room".into(),
            editor: None,
            world: World::for_office(geometry, office.to_string(), 1000),
            seats: Default::default(),
            map,
            capacity: 2,
            epoch_ms: 1000,
            activity,
        },
        records,
    )
}
pub(crate) fn account(user: &str, role: Option<&str>) -> Account {
    Account {
        username: user.into(),
        role: role.map(String::from),
        profile: json!({"username":user,"role":role,
        "characterId":"character-female-a","nickname":" Alice ","sessionToken":"must-not-leak","passwordHash":"must-not-leak"}),
    }
}
pub(crate) fn opening(frame: Value, hash: &str) -> (Opening, Receiver) {
    let (line, rx) = Line::pair();
    (Opening { username: Some(hash.into()), frame, hash: hash.into(), line }, rx)
}
fn read(rx: &mut Receiver) -> Value {
    let packet = rx.packets.try_recv().unwrap();
    let v = decode_server(&packet.bytes).unwrap();
    assert!(!v.to_string().contains("must-not-leak"));
    v
}
pub(crate) fn join(room: &mut Room, user: &str) -> (String, Receiver, Value, Uuid) {
    let (o, mut rx) = opening(json!({"type":"join","options":{"tab":"alice-tab","lastPosition":{"x":-10,"z":0}}}), user);
    let line = o.line.id;
    let id = room.enter(o, Some(account(user, Some("user"))), 1, 1).unwrap();
    let mut token = read(&mut rx);
    assert_eq!(token["type"], "joined");
    assert_eq!(token["sessionId"], id);
    let full = read(&mut rx);
    assert_eq!(full["type"], "full");
    assert!(!full.to_string().contains(token["ticket"].as_str().unwrap()));
    token["type"] = json!("return");
    (id, rx, token, line)
}
#[tokio::test]
async fn first_snapshot_then_only_the_browser_map_and_allowlisted_events() {
    let (mut room, _records) = room();
    let (id, mut rx, _, _) = join(&mut room, "alice");
    let map = read(&mut rx);
    assert_eq!(map["event"], "office-map");
    assert_eq!(map["payload"]["configVersion"], 7);
    assert!(map["payload"].get("blockers").is_none());
    for name in ["map-edit-lock", "ghost-mode-status", "server-version"] {
        assert_eq!(read(&mut rx)["event"], name);
    }
    let (o, mut second) = opening(json!({"type":"join","options":{"mapByHttp":true}}), "bob");
    room.enter(o, Some(account("bob", Some("user"))), 2, 2).unwrap();
    assert_eq!(read(&mut second)["type"], "joined");
    assert_eq!(read(&mut second)["changes"].as_array().unwrap().len(), 2);
    assert_eq!(read(&mut second)["event"], "map-revision");
    room.tick(51);
    let patch = std::iter::from_fn(|| rx.packets.try_recv().ok()).filter_map(|p| decode_server(&p.bytes)).find(|v| v["type"] == "patch").unwrap();
    assert_eq!(patch["changes"][0]["op"], "add");
    room.close(line::RESTART).await;
    assert_eq!(*rx.close.borrow(), Some(line::RESTART));
    assert!(room.world.position(&id).is_none());
}
#[test]
fn consent_survives_receiver_disposal_and_invalidates_the_ticket() {
    let (mut room, _records) = room();
    let (id, rx, token, _) = join(&mut room, "alice");
    rx.consent();
    drop(rx);
    let (o, _rx) = opening(token, "alice");
    assert_eq!(room.verify_ticket(&o, 5).unwrap_err().0, 410);
    room.tick(51);
    assert!(!room.seats.contains_key(&id));
    assert!(room.world.position(&id).is_none());
}
#[test]
fn drop_freezes_immediately_then_away_then_expires() {
    let (mut room, _records) = room();
    let (id, rx, token, line_id) = join(&mut room, "alice");
    room.input(Input { session: id.clone(), line_id, frame: json!({"type":"event","event":"input","payload":{"x":1,"z":0,"moveSeq":1}}) }, 10);
    room.tick(51);
    let step = room.world.position(&id).unwrap();
    assert!(step.0 > -10.);
    drop(rx);
    room.tick(101);
    room.tick(8100);
    assert!(!room.seats[&id].away);
    assert_eq!(room.world.position(&id), Some(step));
    room.tick(8101);
    assert!(room.seats[&id].away);
    let (o, _rx) = opening(token, "alice");
    assert!(room.verify_ticket(&o, 20100).is_ok());
    room.tick(20101);
    assert_eq!(room.verify_ticket(&o, 20101).unwrap_err().0, 410);
    assert!(room.seats.is_empty());
}
#[test]
fn a_successful_return_rotates_ticket_and_rejects_queued_events_from_previous_line() {
    let (mut room, _records) = room();
    let (id, old, token, previous) = join(&mut room, "alice");
    let (wrong, _wrong_receiver) = opening(token.clone(), "another-cookie");
    assert_eq!(room.verify_ticket(&wrong, 2).unwrap_err().0, 410);
    assert_eq!(*old.close.borrow(), None);
    let (o, mut rx) = opening(token.clone(), "alice");
    let line_id = o.line.id;
    assert_eq!(room.enter(o, Some(account("alice", Some("admin"))), 2, 3).unwrap(), id);
    assert_eq!(*old.close.borrow(), Some(line::ABORT));
    assert_ne!(read(&mut rx)["ticket"], token["ticket"]);
    assert_eq!(read(&mut rx)["type"], "full");
    let (replay, _) = opening(token, "alice");
    assert_eq!(room.verify_ticket(&replay, 4).unwrap_err().0, 410);
    let frame = json!({"type":"event","event":"input","payload":{"x":1,"z":0,"moveSeq":7}});
    room.input(Input { session: id.clone(), line_id: previous, frame: frame.clone() }, 5);
    room.tick(55);
    assert_eq!(room.world.position(&id), Some((-10., 0.)));
    room.input(Input { session: id.clone(), line_id, frame }, 60);
    room.tick(110);
    assert!(room.world.position(&id).unwrap().0 > -10.);
}
#[test]
fn takeover_revokes_the_old_seat_and_reuses_its_checked_place() {
    let (mut room, _records) = room();
    let (old, rx, ticket, _) = join(&mut room, "alice");
    let (o, _next) = opening(json!({"type":"join","options":{"tab":"other-tab","lastPosition":{"x":8,"z":2}}}), "other-cookie");
    let id = room.enter(o, Some(account("alice", Some("user"))), 2, 3).unwrap();
    assert_eq!(*rx.close.borrow(), Some(line::REPLACED));
    assert_eq!(room.world.position(&id), Some((-10., 0.)));
    assert!(room.world.position(&old).is_none());
    let (o, _rx) = opening(ticket, "alice");
    assert_eq!(room.verify_ticket(&o, 4).unwrap_err().0, 410);
}
#[test]
fn access_rechecks_distinguish_role_changes_membership_and_sign_in() {
    let (mut room, _records) = room();
    let (id, alice, _, _) = join(&mut room, "alice");
    let (_, bob, _, _) = join(&mut room, "bob");
    let mut accounts = Accounts::from([("alice".to_owned(), account("alice", Some("maintainer")))]);
    room.recheck(Some("alice"), &accounts, 10);
    assert_eq!(room.seats[&id].role, "maintainer");
    assert!(alice.close.borrow().is_none());
    accounts.insert("alice".into(), account("alice", None));
    room.recheck(None, &accounts, 20);
    assert_eq!(*alice.close.borrow(), Some(line::REVOKED));
    assert_eq!(*bob.close.borrow(), Some(line::SIGNED_OUT));
}
#[test]
fn an_unanswered_return_keeps_existing_rights_without_renewing_their_lifetime() {
    let (mut room, _records) = room();
    let (id, rx, token, _) = join(&mut room, "alice");
    drop(rx);
    room.tick(101);
    let (o, new) = opening(token, "alice");
    room.return_unchecked(o, 3101).unwrap();
    assert_eq!(room.seats[&id].checked_ms, 1);
    room.tick(60000);
    assert!(!room.seats.is_empty());
    room.tick(60001);
    assert_eq!(*new.close.borrow(), Some((4013, "Your access could not be checked. Please try again.")));
    assert!(room.seats.is_empty());
}

#[test]
fn movement_refreshes_activity_at_most_once_per_minute() {
    let (mut room, mut records) = room();
    let (id, _rx, _, line_id) = join(&mut room, "alice");
    assert_eq!(records.try_recv().unwrap().1, "office.join");
    for at in [59_999, 60_000, 60_001, 119_999, 120_000] {
        room.input(Input { session: id.clone(), line_id, frame: json!({"event":"input","payload":{"x":0,"z":1}}) }, at);
        assert_eq!(records.try_recv().ok().map(|r| r.1), (at % 60_000 == 0).then_some("refresh"));
    }
}

fn vehicle_activity_room() -> (Room, mpsc::Receiver<Activity>) {
    let mut value: Value = serde_json::from_str(include_str!("../tests/finished-map.json")).unwrap();
    value["version"] = json!(2);
    value["vehicleInteractionReachM"] = json!(3.6);
    value["seatOfferReachM"] = json!(1.5);
    value["vehicles"] = json!([{
        "id":"activity-car", "vehicleId":"mount-horse", "x":-8, "z":0, "rotation":0,
        "width":1.2, "depth":2.2, "clearanceM":0.25, "collision":true, "drivable":true
    }]);
    room_from_map(value)
}

#[test]
fn vehicle_activity_keeps_authenticated_actor_kind_and_vehicle_location() {
    let (mut room, mut records) = vehicle_activity_room();
    let (id, _rx, _, line_id) = join(&mut room, "alice");
    assert_eq!(records.try_recv().unwrap(), ("alice".into(), "office.join", None));
    let frame = json!({"event":"vehicle-interact","payload":{"propId":"activity-car","vehicleId":"forged-vehicle"}});
    room.input(Input { session: id.clone(), line_id: Uuid::new_v4(), frame: frame.clone() }, 2);
    room.input(Input { session: "unknown-session".into(), line_id, frame: frame.clone() }, 2);
    assert!(records.try_recv().is_err());
    room.input(Input { session: id.clone(), line_id, frame }, 3);
    assert_eq!(records.try_recv().unwrap(), ("alice".into(), "vehicle.enter", Some("mount-horse".into())));
    room.tick(50);
    assert!(records.try_recv().is_err(), "ticks cannot duplicate a drained activity");
    room.input(Input { session: id.clone(), line_id, frame: json!({"event":"vehicle","payload":""}) }, 51);
    assert_eq!(records.try_recv().unwrap(), ("alice".into(), "vehicle.leave", Some("mount-horse".into())));
    room.input(Input { session: id, line_id, frame: json!({"event":"vehicle","payload":""}) }, 52);
    assert!(records.try_recv().is_err(), "an unmounted person creates no leave activity");
}

#[test]
fn an_occupied_vehicle_refusal_does_not_create_an_enter_activity() {
    let (mut room, mut records) = vehicle_activity_room();
    let (driver, _first, _, driver_line) = join(&mut room, "alice");
    let (other, _second, _, other_line) = join(&mut room, "bob");
    while records.try_recv().is_ok() {}
    let frame = json!({"event":"vehicle-interact","payload":{"propId":"activity-car"}});
    room.input(Input { session: driver, line_id: driver_line, frame: frame.clone() }, 3);
    assert_eq!(records.try_recv().unwrap(), ("alice".into(), "vehicle.enter", Some("mount-horse".into())));
    room.input(Input { session: other, line_id: other_line, frame }, 4);
    assert!(records.try_recv().is_err());
}

#[test]
fn activity_queue_overflow_drops_the_record_and_keeps_vehicle_controls_usable() {
    let (mut room, mut records) = vehicle_activity_room();
    let (id, _rx, _, line_id) = join(&mut room, "alice");
    while room.activity.capacity() > 0 {
        room.activity.try_send(("alice".into(), "refresh", None)).unwrap();
    }
    room.input(Input { session: id.clone(), line_id, frame: json!({"event":"vehicle-interact","payload":{"propId":"activity-car"}}) }, 2);
    assert_eq!(std::iter::from_fn(|| records.try_recv().ok()).count(), 8);
    room.input(Input { session: id, line_id, frame: json!({"event":"vehicle","payload":""}) }, 3);
    assert_eq!(records.try_recv().unwrap(), ("alice".into(), "vehicle.leave", Some("mount-horse".into())));
    assert!(records.try_recv().is_err());
}

#[test]
fn spatial_request_refreshes_the_zone_map_and_clock_on_the_requesting_line() {
    let (mut room, _records) = room();
    let (id, mut rx, _, line_id) = join(&mut room, "alice");
    while rx.packets.try_recv().is_ok() {}
    room.input(Input { session: id, line_id, frame: json!({"event":"request-spatial-state","payload":null}) }, 125);
    for name in ["spotlight-state", "proximity", "proximity-group", "meeting-zone", "media-zone", "zone-locks", "map-edit-lock", "map-revision"] {
        assert_eq!(read(&mut rx)["event"], name);
    }
    assert_eq!(read(&mut rx), json!({"type":"event","event":"signal-time","payload":{"nowMs":1125}}));
}

#[test]
#[ignore = "release timing only: cargo test --release walking_room_ticks -- --ignored --nocapture"]
fn walking_room_ticks() {
    use office_server::world::TICK_INTERVAL_MS;
    use std::time::Instant;

    const WALKERS: usize = 140;
    const TICKS: usize = 500;
    let (mut room, mut records) = room();
    room.capacity = WALKERS;
    let mut clients = Vec::new();
    for i in 0..WALKERS {
        let (id, rx, _, line_id) = join(&mut room, &format!("walker{i}"));
        clients.push((id, line_id, rx));
        records.try_recv().unwrap();
    }
    // Establish every observer's baseline and drain the join traffic.
    room.tick(TICK_INTERVAL_MS);
    for (_, _, rx) in &mut clients {
        while rx.packets.try_recv().is_ok() {}
    }
    let mut samples = Vec::with_capacity(TICKS);
    let mut patches = 0;
    for tick in 0..TICKS {
        let now = (tick as u64 + 2) * TICK_INTERVAL_MS;
        if tick % 2 == 0 {
            let seq = tick / 2 + 1;
            for (i, (id, line_id, _)) in clients.iter().enumerate() {
                let angle = (seq / 15) as f64 * 2.4 + i as f64;
                let frame = json!({"event":"input","payload":{"x":angle.cos(),"z":angle.sin(),"moveSeq":seq}});
                room.input(Input { session: id.clone(), line_id: *line_id, frame }, now);
            }
        }
        let start = Instant::now();
        room.tick(now);
        samples.push(start.elapsed().as_secs_f64() * 1000.);
        for (_, _, rx) in &mut clients {
            while let Ok(packet) = rx.packets.try_recv() {
                patches += usize::from(packet.bytes[1] == 3);
            }
        }
    }
    assert_eq!(patches, WALKERS * TICKS);
    samples.sort_unstable_by(f64::total_cmp);
    let mean = samples.iter().sum::<f64>() / TICKS as f64;
    let p99 = samples[TICKS * 99 / 100 - 1];
    println!("{WALKERS} walkers, {TICKS} room ticks: mean {mean:.3} ms, p99 {p99:.3} ms");
}

#[tokio::test]
async fn disposal_closes_lines_then_waits_for_the_last_activity_write() {
    use tokio::sync::oneshot;
    use tokio::time::{Duration, timeout};

    for end in [line::RESTART, line::DELETED] {
        let (mut room, mut records) = room();
        let (_, mut alice, _, _) = join(&mut room, "alice");
        let (_, mut bob, _, _) = join(&mut room, "bob");
        while room.activity.capacity() > 0 {
            room.activity.try_send(("alice".into(), "refresh", None)).unwrap();
        }
        let (start, paused) = oneshot::channel();
        let (ready, waiting) = oneshot::channel();
        let (release, blocked) = oneshot::channel();
        let writer = tokio::spawn(async move {
            paused.await.unwrap();
            let mut leaves = Vec::new();
            while let Some((user, kind, _)) = records.recv().await {
                if kind == "office.leave" {
                    leaves.push(user);
                }
            }
            leaves.sort();
            ready.send(leaves).unwrap();
            blocked.await.unwrap();
        });
        let task = tokio::spawn(crate::actor::dispose(room, end, writer));
        timeout(Duration::from_secs(1), async {
            alice.close.changed().await.unwrap();
            bob.close.changed().await.unwrap();
        })
        .await
        .unwrap();
        start.send(()).unwrap();
        assert_eq!(timeout(Duration::from_secs(1), waiting).await.unwrap().unwrap(), ["alice", "bob"]);
        assert_eq!(*alice.close.borrow(), Some(end));
        assert_eq!(*bob.close.borrow(), Some(end));
        assert!(!task.is_finished());
        release.send(()).unwrap();
        timeout(Duration::from_secs(1), task).await.unwrap().unwrap();
    }
}

mod travel_timing;

#[tokio::test]
async fn retirement_and_shutdown_dispose_unclaimed_journey_and_follow_results() {
    let (mut room, _records) = room();
    let (a, first, _, line_a) = join(&mut room, "alice");
    let (o, second) = opening(json!({"type":"join","options":{"lastPosition":{"x":-2,"z":6}}}), "bob");
    let line_b = o.line.id;
    let b = room.enter(o, Some(account("bob", Some("user"))), 2, 2).unwrap();
    room.input(Input { session: a.clone(), line_id: line_a, frame: json!({"event":"auto-move","payload":{"x":-15,"z":-10}}) }, 5);
    room.input(Input { session: b.clone(), line_id: line_b, frame: json!({"event":"follow-player","payload":{"targetSessionId":a}}) }, 5);
    // Process stop drains pending journeys and closes both lines.
    room.close(line::RESTART).await;
    assert_eq!(*first.close.borrow(), Some(line::RESTART));
    assert_eq!(*second.close.borrow(), Some(line::RESTART));
    room.world.tick(50);
    assert_eq!(room.world.position(&a), None);
    assert_eq!(room.world.position(&b), None);
    assert!(room.world.take_directed().is_empty());
}

#[test]
fn empty_room_owner_read_preserves_the_first_public_list() {
    let (mut room, _records) = room();
    room.world.private_owners(&Default::default(), 0);
    room.world.refresh_voice(0);
    // No envelope (including an invalid one) should reach the logger.
    assert!(room.world.take_snapshots().is_empty());
    room.broadcast();
    room.tick(1);
    let (_, mut rx, _, _) = join(&mut room, "alice");
    let frames: Vec<_> = std::iter::from_fn(|| rx.packets.try_recv().ok()).filter_map(|p| decode_server(&p.bytes)).collect();
    let first = frames.iter().find(|f| f["event"] == "public-conversations").unwrap();
    let payload = &first["payload"];
    assert_eq!(payload["officeId"], room.office.to_string());
    assert!(payload["roomIncarnationId"].as_str().is_some_and(|s| !s.is_empty()));
    assert_eq!(payload["revision"], 1);
    assert_eq!(payload["conversations"], json!([]));
}
