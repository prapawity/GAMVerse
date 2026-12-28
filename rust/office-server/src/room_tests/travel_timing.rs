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

fn run(fixture: &Value, follow: bool) {
    let value = &fixture["map"];
    let office = Uuid::try_parse(value["officeId"].as_str().unwrap()).unwrap();
    let (map, geometry) = map::parse(office, value.clone()).unwrap();
    let count = if follow { PEOPLE + GROUPS } else { PEOPLE };
    let (activity, _records) = mpsc::channel(count * 2);
    let mut room =
        Room { office, id: "village".into(), world: World::new(geometry), seats: Default::default(), map, capacity: count, epoch_ms: 1000, activity };
    let (tx, rx) = std::sync::mpsc::sync_channel(4096);
    room.world.observe_search_times(tx);
    let mut clients = Vec::new();
    let lanes = &fixture["lanes"];
    let places = &fixture["workplaces"];
    assert_eq!(places.as_array().unwrap().len(), PEOPLE);
    for i in 0..count {
        let at = if !follow {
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
    }
    room.tick(TICK_INTERVAL_MS);
    let input =
        |i: usize, event: &str, payload: Value| Input { session: clients[i].0.clone(), line_id: clients[i].1, frame: json!({"event":event,"payload":payload}) };
    for i in 0..PEOPLE {
        let cmd =
            if follow { input(i, "follow-player", json!({"targetSessionId": clients[PEOPLE+i%GROUPS].0})) } else { input(i, "auto-move", places[i].clone()) };
        room.input(cmd, TICK_INTERVAL_MS);
    }
    let mut samples = Vec::new();
    let mut accepted = 0;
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
        let before = Instant::now();
        room.tick(now);
        samples.push(before.elapsed());
        let mut changed = 0;
        for (i, (id, _, packets)) in clients.iter_mut().enumerate() {
            if i < PEOPLE {
                let at = room.world.position(id);
                changed += usize::from(at != positions[i]);
                positions[i] = at;
            }
            while let Ok(packet) = packets.packets.try_recv() {
                if packet.bytes[1] != 1 {
                    continue;
                }
                let frame = decode_server(&packet.bytes).unwrap();
                let status = &frame["payload"]["status"];
                if frame["event"] == "follow-alert" || (frame["event"] == "auto-move-status" && status == "started") {
                    accepted += 1;
                }
                assert!(!matches!(status.as_str(), Some("unreachable" | "blocked" | "unavailable" | "target-left")), "{i}: {frame}");
            }
        }
        moving = moving.max(changed);
    }
    let (wait, searches): (Vec<_>, Vec<_>) = rx.try_iter().unzip();
    println!("Village, {PEOPLE} {}, peak {moving} moving, {accepted} accepted", if follow { "followers + 10 leaders" } else { "journeys" });
    report("Room tick", samples);
    report("Worker search (includes cold grid)", searches);
    report("Queue wait", wait);
    assert_eq!(room.seats.len(), count);
    assert_eq!(accepted, PEOPLE);
    assert_eq!(moving, PEOPLE);
}

#[test]
#[ignore = "release timing with workspace Node packages installed"]
fn village_room_ticks() {
    let output =
        Command::new("node").current_dir("../../packages/shared").args(["--import", "tsx", "../../rust/office-server/tests/travel-map.mjs"]).output().unwrap();
    assert!(output.status.success(), "{}", String::from_utf8_lossy(&output.stderr));
    let fixture = serde_json::from_slice(&output.stdout).unwrap();
    run(&fixture, false);
    run(&fixture, true);
}
