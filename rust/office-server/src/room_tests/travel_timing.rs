//! Release only. Uses the complete Room::tick (including projections and
//! enqueuing frames), real workers, and real 50 ms intervals between ticks.
use super::*;
use office_server::world::TICK_INTERVAL_MS;
use std::{
    process::Command,
    time::{Duration, Instant},
};

const PEOPLE: usize = 140;
const GROUPS: usize = 10;
const TICKS: u64 = 100;

fn report(label: &str, mut times: Vec<Duration>) {
    times.sort_unstable();
    let mean = times.iter().map(Duration::as_secs_f64).sum::<f64>() * 1000. / times.len() as f64;
    let p99 = times[(times.len() * 99).div_ceil(100) - 1].as_secs_f64() * 1000.;
    println!("{label} (n={}): mean {mean:.3} ms, p99 {p99:.3} ms", times.len());
}

enum Load {
    Journeys,
    Following,
    Mixed,
}
fn run(fixture: &Value, load: Load) {
    let follow = matches!(load, Load::Following);
    let drivers = if matches!(load, Load::Mixed) { 40 } else { 0 };
    let travellers = PEOPLE - drivers;
    let value = &fixture[if drivers == 0 { "map" } else { "mixed" }];
    let office = Uuid::try_parse(value["officeId"].as_str().unwrap()).unwrap();
    let (map, geometry) = map::parse(office, value.clone()).unwrap();
    let count = if follow { PEOPLE + GROUPS } else { PEOPLE };
    let (activity, mut records) = mpsc::channel(count * 2);
    let mut room = Room {
        office,
        id: "village".into(),
        editor: None,
        world: World::for_office(geometry, office.to_string(), 1000),
        seats: Default::default(),
        map,
        capacity: count,
        epoch_ms: 1000,
        activity,
    };
    let (tx, rx) = std::sync::mpsc::sync_channel(4096);
    room.world.observe_search_times(tx);
    let mut clients = Vec::new();
    let lanes = &fixture["lanes"];
    let places = &fixture["workplaces"];
    assert_eq!(places.as_array().unwrap().len(), PEOPLE);
    for i in 0..count {
        let at = if drivers > 0 && i >= travellers {
            &fixture["starts"][i - travellers]
        } else if !follow {
            &lanes[i]
        } else if i < PEOPLE {
            &places[i]
        } else {
            &lanes[(i - PEOPLE) * 14]
        };
        let user = format!("walker{i}");
        let (o, mut packets) = opening(json!({"type":"join","options":{"mapByHttp":true,"lastPosition":at}}), &user);
        let line = o.line.id;
        let id = room.enter(o, Some(account(&user, Some("user"))), 1, 1).unwrap();
        while packets.packets.try_recv().is_ok() {}
        clients.push((id, line, packets));
        while records.try_recv().is_ok() {}
    }
    room.tick(TICK_INTERVAL_MS);
    let input =
        |i: usize, event: &str, payload: Value| Input { session: clients[i].0.clone(), line_id: clients[i].1, frame: json!({"event":event,"payload":payload}) };
    for i in travellers..PEOPLE {
        room.input(input(i, "vehicle-interact", json!({"propId":format!("driver-{}",i-travellers)})), TICK_INTERVAL_MS);
    }
    for i in 0..travellers {
        let cmd =
            if follow { input(i, "follow-player", json!({"targetSessionId": clients[PEOPLE+i%GROUPS].0})) } else { input(i, "auto-move", places[i].clone()) };
        room.input(cmd, TICK_INTERVAL_MS);
    }
    let mut samples = Vec::new();
    let mut accepted = 0;
    let mut entered = 0;
    let mut moving = 0;
    let mut positions: Vec<_> = clients.iter().take(PEOPLE).map(|(id, _, _)| room.world.position(id)).collect();
    let start = Instant::now();
    for tick in 1..=TICKS {
        let now = (tick + 1) * TICK_INTERVAL_MS;
        std::thread::sleep((start + Duration::from_millis(tick * TICK_INTERVAL_MS)).saturating_duration_since(Instant::now()));
        if follow && accepted == PEOPLE && tick % 3 == 0 {
            for (id, line_id, _) in &clients[PEOPLE..] {
                let x = if tick % 6 == 0 { 1 } else { -1 };
                room.input(Input { session: id.clone(), line_id: *line_id, frame: json!({"event":"input","payload":{"x":x,"z":0}}) }, now);
            }
        }
        if drivers > 0 && tick % 2 == 1 {
            for (id, line_id, _) in &clients[travellers..] {
                let x = if tick % 4 == 1 { 1 } else { -1 };
                room.input(Input { session: id.clone(), line_id: *line_id, frame: json!({"event":"input","payload":{"x":x,"z":0}}) }, now);
            }
        }
        let before = Instant::now();
        room.tick(now);
        samples.push(before.elapsed());
        while records.try_recv().is_ok() {}
        let mut changed = 0;
        for (i, (id, _, packets)) in clients.iter_mut().enumerate() {
            if i < PEOPLE {
                let at = room.world.position(id);
                if i >= travellers {
                    assert_ne!(at, positions[i], "driver {i} stopped on tick {tick}");
                }
                changed += usize::from(at != positions[i]);
                positions[i] = at;
            }
            while let Ok(packet) = packets.packets.try_recv() {
                if packet.bytes[1] != 1 {
                    continue;
                }
                let frame = decode_server(&packet.bytes).unwrap();
                let status = &frame["payload"]["status"];
                if frame["event"] == "vehicle-interact-status" {
                    assert_eq!(status, "entered", "driver {i}: {frame}");
                    entered += 1;
                }
                if frame["event"] == "follow-alert" || (frame["event"] == "auto-move-status" && status == "started") {
                    accepted += 1;
                }
                assert!(!matches!(status.as_str(), Some("unreachable" | "blocked" | "unavailable" | "target-left")), "{i}: {frame}");
            }
        }
        moving = moving.max(changed);
    }
    let (wait, searches): (Vec<_>, Vec<_>) = rx.try_iter().unzip();
    println!(
        "Village, {PEOPLE} {}, peak {moving} moving, {accepted} accepted",
        match load {
            Load::Following => "followers + 10 leaders",
            Load::Journeys => "journeys",
            Load::Mixed => "people (40 drivers, 100 journeys)",
        }
    );
    report("Room tick", samples);
    report("Worker search (includes cold grid)", searches);
    report("Queue wait", wait);
    assert_eq!(room.seats.len(), count);
    assert_eq!(accepted, travellers);
    assert_eq!(entered, drivers);
    assert_eq!(moving, PEOPLE);
}

#[test]
#[ignore = "release timing with workspace Node packages installed"]
fn village_room_ticks() {
    let output =
        Command::new("node").current_dir("../../packages/shared").args(["--import", "tsx", "../../rust/office-server/tests/travel-map.mjs"]).output().unwrap();
    assert!(output.status.success(), "{}", String::from_utf8_lossy(&output.stderr));
    let fixture = serde_json::from_slice(&output.stdout).unwrap();
    run(&fixture, Load::Journeys);
    run(&fixture, Load::Following);
    run(&fixture, Load::Mixed);
}

/// Seven locked meetings with ten listeners each, seven recording requests,
/// and seventy walking in the open. Includes actor projections and transport
/// encoding. Service calls and the simulated network drains are outside time.
#[test]
#[ignore = "release timing for locked rooms, activity flags and proximity churn"]
fn conversation_room_ticks() {
    const ZONES: usize = 7;
    const LISTENERS: usize = 10;
    const INSIDE: usize = ZONES * LISTENERS;
    let mut fixture: Value = serde_json::from_str(include_str!("../../tests/finished-map.json")).unwrap();
    fixture["zones"] = Value::Array(
        (0..ZONES)
            .map(|k| json!({"id":format!("talk-{k}"),"kind":"meeting","name":format!("Meeting {k}"),"x":k as f64*8.-24.,"z":-16.,"width":7.,"depth":7.}))
            .collect(),
    );
    let (mut room, mut records) = room_from_map(fixture);
    room.capacity = PEOPLE;
    let mut clients = Vec::new();
    for i in 0..PEOPLE {
        let user = format!("talker{i}");
        let x = (i / LISTENERS % ZONES) as f64 * 8. - 24. + (i % 5) as f64 - 2.;
        let z = if i < INSIDE { -16. } else { 14. } + ((i % LISTENERS) / 5) as f64 * 1.5;
        let (o, rx) = opening(json!({"type":"join","options":{"mapByHttp":true,"lastPosition":{"x":x,"z":z}}}), &user);
        let line = o.line.id;
        let id = room.enter(o, Some(account(&user, Some("user"))), 1, 1).unwrap();
        clients.push((id, line, rx));
        while records.try_recv().is_ok() {}
        for (_, _, rx) in &mut clients {
            while rx.packets.try_recv().is_ok() {}
        }
    }
    room.tick(50);
    for k in 0..ZONES {
        let id = &clients[k * LISTENERS].0;
        let zone = format!("talk-{k}");
        room.world.social_event(id, "zone-lock", &json!({"zoneId":zone,"locked":true}), 100, true);
        assert!(room.world.locked(&zone));
        room.world.social_event(
            id,
            "meeting-recording-control",
            &json!({"zoneId":zone,"action":"request","requestId":format!("recording-request-{k}")}),
            101,
            true,
        );
    }
    room.tick(150);
    let mut requests = 0;
    for (_, _, rx) in &mut clients {
        while let Ok(p) = rx.packets.try_recv() {
            if p.bytes[1] == 1 && decode_server(&p.bytes).is_some_and(|frame| frame["event"] == "meeting-recording-consent-request") {
                requests += 1;
            }
        }
    }
    assert_eq!(requests, INSIDE - ZONES);
    let mut samples = Vec::new();
    for tick in 0..500 {
        let now = (tick + 4) * TICK_INTERVAL_MS;
        for (i, (id, line_id, _)) in clients.iter().enumerate() {
            if tick % 10 == i as u64 % 10 {
                room.world.social_event(id, "media-activity", &json!({"microphone":tick%20<10,"camera":i%2==0,"screenShare":i%10==0}), now, true);
            }
            if i >= INSIDE && tick % 4 == 0 {
                let z = if (tick / 32 + i as u64).is_multiple_of(2) { 1 } else { -1 };
                room.input(Input { session: id.clone(), line_id: *line_id, frame: json!({"event":"input","payload":{"x":0,"z":z}}) }, now);
            }
        }
        let started = Instant::now();
        room.tick(now);
        samples.push(started.elapsed());
        for (_, _, rx) in &mut clients {
            while rx.packets.try_recv().is_ok() {}
        }
        while records.try_recv().is_ok() {}
    }
    assert_eq!(room.seats.len(), PEOPLE);
    assert!(clients.iter().take(INSIDE).all(|(id, _, _)| room.world.voice_grant(id).is_some_and(|g| g.members.len() == LISTENERS)));
    report("140 people (70 in locked meetings, 70 walking), room tick", samples);
}
