use super::*;
use crate::protocol::{decode_client, encode_client, encode_server};
use office_rules::js_math::hypot;
use std::{
    thread,
    time::{Duration, Instant},
};

fn office() -> World {
    let mut map = map();
    map.width = 60.;
    map.depth = 60.;
    let mut w = World::new(map);
    join(&mut w, "a", -12., 6.);
    join(&mut w, "b", 0., 6.);
    w
}

fn messages(w: &mut World) -> Vec<(String, Value)> {
    let messages = w.take_directed();
    for (_, frame) in &messages {
        assert!(encode_server(frame).is_some(), "invalid v1 event {frame}");
    }
    messages
}

// Drive the actual workers without relying on a race between sleep and completion.
fn until(w: &mut World, now: &mut u64, event: &str, status: &str) -> Value {
    let limit = Instant::now() + Duration::from_secs(4);
    loop {
        for (_, frame) in messages(w) {
            if frame["event"] == event && (status.is_empty() || frame["payload"]["status"] == status) {
                return frame["payload"].clone();
            }
            assert_ne!(frame["payload"]["status"], "unreachable", "{frame}");
        }
        assert!(Instant::now() < limit, "waiting for {event} {status}");
        thread::sleep(Duration::from_millis(2));
        *now += TICK_INTERVAL_MS;
        w.tick(*now);
    }
}

#[test]
fn only_accepted_place_routes_mount_and_manual_input_dismounts() {
    for double in [false, true] {
        let mut w = office();
        let mut now = 0;
        w.event("a", "input", &json!({"x":0,"z":0,"moveSeq":17}), 0);
        let payload = json!({"x":-2,"z":6,"doubleClick":double,"requestId":"go"});
        let frame = json!({"type":"event","event":"auto-move","payload":payload});
        assert_eq!(decode_client(&encode_client(&frame).unwrap()), Some(frame));
        w.event("a", "auto-move", &payload, 0);
        assert!(!w.people["a"].riding_horse);
        let started = until(&mut w, &mut now, "auto-move-status", "started");
        assert_eq!(started, json!({"status":"started","aim":"place","requestId":"go","destination":{"x":-2.,"z":6.},"lastMoveSeq":17}));
        assert!(w.people["a"].riding_horse);
        let first = w.people["a"].position.x;
        assert!((first + 12. - if double { 1.89 } else { 0.63 }).abs() < 1e-9);
        w.event("a", "input", &json!({"x":0,"z":0,"moveSeq":18}), now);
        assert!(w.people["a"].riding_horse);
        w.event("a", "input", &json!({"x":0,"z":1,"sprint":true,"moveSeq":19}), now);
        assert!(!w.people["a"].riding_horse);
        assert_eq!(messages(&mut w)[0].1["payload"], json!({"status":"cancelled","requestId":"go","aim":"place"}));
        w.tick(now + 50);
        assert_eq!(w.people["a"].position.x, first);
        assert!((w.people["a"].position.z - 6.63).abs() < 1e-9);
    }
    assert!(encode_client(&json!({"type":"event","event":"auto-move","payload":{"x":1,"z":2,"doubleClick":1}})).is_none());
}

#[test]
fn simultaneous_start_and_arrival_are_both_delivered_and_refusals_keep_correlation() {
    let mut w = office();
    let mut now = 0;
    w.event("a", "auto-move", &json!({"x":-12,"z":6}), now);
    for _ in 0..100 {
        thread::sleep(Duration::from_millis(2));
        now += 50;
        w.tick(now);
        if w.people["a"].travel.is_none() {
            break;
        }
    }
    let frames = messages(&mut w);
    assert_eq!(frames.len(), 2);
    assert_eq!(frames[0].1["payload"]["status"], "started");
    assert_eq!(frames[1].1["payload"]["status"], "arrived");
    assert!(!w.people["a"].riding_horse);
    w.event("a", "auto-move", &json!({"x":99,"z":6,"requestId":"no"}), now);
    assert_eq!(until(&mut w, &mut now, "auto-move-status", "unreachable"), json!({"requestId":"no","status":"unreachable","aim":"place","reason":"outside"}));
    w.event("a", "auto-move-to-player", &json!({"targetSessionId":"a"}), now);
    assert_eq!(messages(&mut w)[0].1["payload"]["reason"], "person-left");
}

#[test]
fn visit_crosses_corners_and_faces_the_named_person() {
    let mut w = office();
    w.people.get_mut("a").unwrap().position = Position { x: -12., z: 0. };
    w.people.get_mut("b").unwrap().position = Position { x: 12., z: 0. };
    let mut now = 0;
    w.event("a", "auto-move-to-player", &json!({"targetSessionId":"b","requestId":"visit"}), now);
    until(&mut w, &mut now, "auto-move-status", "started");
    assert!(w.people["a"].riding_horse);
    let result = until(&mut w, &mut now, "auto-move-status", "arrived");
    assert_eq!(result["name"], "b");
    let a = &w.people["a"];
    assert_eq!(a.zone_id.as_deref(), Some("meeting"));
    assert!((1.2..=2.).contains(&hypot(12. - a.position.x, a.position.z)));
    assert_eq!(a.rotation, (12. - a.position.x).atan2(-a.position.z));
    assert!(!a.riding_horse);
}

#[test]
fn old_map_and_cancelled_request_cannot_install_a_route() {
    for change in ["map", "cancel", "key", "ghost"] {
        let mut w = office();
        w.searches.manual_worker();
        w.event("a", "auto-move", &json!({"x":-5,"z":6}), 0);
        let finish = w.searches.start_job().unwrap();
        match change {
            "map" => Arc::make_mut(&mut w.map).config_version += 1,
            "cancel" => {
                w.event("a", "auto-move-cancel", &Value::Null, 1);
            }
            "key" => {
                w.event("a", "input", &json!({"x":0,"z":1}), 1);
            }
            _ => {
                w.event("a", "ghost-mode", &json!({"enabled":true}), 1);
            }
        }
        finish(&mut w.searches);
        let x = w.people["a"].position.x;
        w.tick(50);
        assert_eq!(w.people["a"].position.x, x);
        assert!(!w.people["a"].riding_horse);
        let m = messages(&mut w);
        if change == "map" {
            assert!(m.is_empty());
            w.tick(10_000);
            assert_eq!(messages(&mut w)[0].1["payload"]["reason"], "busy");
        } else {
            assert_eq!(m[0].1["payload"]["status"], "cancelled");
            assert!(w.people["a"].travel.is_none());
        }
    }
}

#[test]
fn adjusted_visit_uses_remaining_length_for_speed_and_horse_choice() {
    let mut w = office();
    w.searches.manual_worker();
    w.people.get_mut("a").unwrap().position.x = -16.;
    w.event("a", "auto-move-to-player", &json!({"targetSessionId":"b"}), 0);
    let finish = w.searches.start_job().unwrap();
    // Someone else claims the worker's selected spot before it is delivered.
    join(&mut w, "c", -1.5, 6.);
    finish(&mut w.searches);
    w.tick(50);
    let adjust = w.searches.start_job().expect("concurrent destination needs an adjustment");
    let at = Position { x: -10., z: 6. };
    w.people.get_mut("a").unwrap().position = at;
    adjust(&mut w.searches);
    w.tick(100);
    let visitor = &w.people["a"];
    assert!(!visitor.riding_horse);
    assert!((super::super::progress::distance(at, visitor.position) - 0.315).abs() < 1e-9);
    assert!(super::super::progress::distance(visitor.reserved(), w.people["c"].position) >= 0.9);
    assert_eq!(messages(&mut w)[0].1["payload"]["status"], "started");
}

#[test]
fn a_new_link_across_a_wall_stops_a_ride_and_retries_the_search() {
    let mut w = office();
    w.searches.manual_worker();
    w.people.get_mut("a").unwrap().position.x = -16.;
    w.event("a", "auto-move-to-player", &json!({"targetSessionId":"b"}), 0);
    w.searches.start_job().unwrap()(&mut w.searches);
    w.tick(50);
    assert!(w.people["a"].riding_horse);
    w.people.get_mut("b").unwrap().position.x = 6.;
    w.tick(500);
    let renewal = w.searches.start_job().unwrap();
    // The original link ran above the wall. The new one cuts across it.
    let at = Position { x: 1., z: 0. };
    w.people.get_mut("a").unwrap().position = at;
    renewal(&mut w.searches);
    w.tick(550);
    assert_eq!(w.people["a"].position, at);
    assert!(!w.people["a"].riding_horse);
    assert_eq!(w.people["a"].reserved(), at);
    w.tick(1000);
    assert!(w.searches.start_job().is_some());
}

#[test]
fn a_blocked_follow_link_repaths_without_alerting_or_refusing() {
    let mut w = office();
    w.searches.manual_worker();
    w.people.get_mut("b").unwrap().position.x = 6.;
    w.event("a", "follow-player", &json!({"targetSessionId":"b"}), 0);
    assert_eq!(messages(&mut w)[0].1["payload"]["status"], "started");
    w.people.get_mut("a").unwrap().position = Position { x: 1., z: 0. };
    w.searches.start_job().unwrap()(&mut w.searches);
    w.tick(500);
    assert!(messages(&mut w).is_empty());
    assert_eq!(w.position("a"), Some((1., 0.)));
    let repath = w.searches.start_job().expect("retry immediately once admitted");
    repath(&mut w.searches);
    w.tick(550);
    assert_eq!(messages(&mut w)[0].1["event"], "follow-alert");
}

#[test]
fn takeover_drop_away_and_removal_discard_pending_travel() {
    for kind in ["auto-move-to-player", "follow-player"] {
        for end in ["takeover", "drop", "return", "away", "leave"] {
            let mut w = office();
            w.event("a", kind, &json!({"targetSessionId":"b"}), 0);
            assert!(w.people["a"].travel.is_some());
            messages(&mut w);
            match end {
                "takeover" => assert!(w.join("new", Some("a"), &json!({"username":"a"}), &Value::Null, 1)),
                "drop" => {
                    w.drop_input("a");
                    assert!(w.restore("a", &json!({})));
                }
                "return" => assert!(w.restore("a", &json!({}))),
                "away" => w.away("a"),
                _ => w.remove("a"),
            }
            w.tick(50);
            w.tick(600);
            for (id, p) in &w.people {
                assert!(p.travel.is_none() && !p.riding_horse);
                if id != "b" {
                    assert_eq!(p.position.x, -12.);
                }
            }
            assert!(messages(&mut w).iter().all(|(_, f)| f["event"] != "follow-alert" && f["event"] != "auto-move-status"));
        }
    }
}

#[test]
fn target_departure_ends_visits_and_pending_follows_without_alerting() {
    let mut w = office();
    join(&mut w, "c", -8., 8.);
    w.event("a", "auto-move-to-player", &json!({"targetSessionId":"b","requestId":"visit"}), 0);
    w.event("c", "follow-player", &json!({"targetSessionId":"b"}), 0);
    messages(&mut w);
    w.drop_input("b");
    w.tick(50);
    let m = messages(&mut w);
    assert_eq!(m.len(), 2);
    assert_eq!(m[0].1["payload"], json!({"name":"b","aim":"person","requestId":"visit","status":"unreachable","reason":"person-left"}));
    assert_eq!(m[1].1["payload"], json!({"status":"target-left","targetSessionId":"b"}));
    assert!(w.people.values().all(|p| p.travel.is_none()));
    w.event("a", "follow-player", &json!({"targetSessionId":"b"}), 600);
    assert_eq!(messages(&mut w)[0].1["payload"]["status"], "unavailable");
}

#[test]
fn follow_matches_sprint_repaths_and_only_the_target_can_cancel() {
    let mut w = office();
    w.searches.manual_worker();
    join(&mut w, "c", -8., 8.);
    w.event("a", "follow-player", &json!({"targetSessionId":"b"}), 0);
    assert_eq!(messages(&mut w)[0].1["payload"], json!({"status":"started","targetSessionId":"b","targetName":"b"}));
    let mut now = TICK_INTERVAL_MS;
    w.searches.start_job().unwrap()(&mut w.searches);
    w.tick(now);
    let alert = messages(&mut w);
    assert_eq!(alert[0].1["event"], "follow-alert");
    assert_eq!(alert[0].1["payload"], json!({"followerSessionId":"a","followerName":"a"}));
    w.event("c", "follow-cancel", &json!({"followerSessionId":"a"}), now);
    assert!(messages(&mut w).is_empty());
    let before = w.people["a"].position.x;
    w.event("b", "input", &json!({"x":1,"z":0,"sprint":true}), now);
    w.tick(now + 50);
    assert!((w.people["a"].position.x - before - 0.63).abs() < 1e-9);
    for _ in 0..75 {
        if let Some(finish) = w.searches.start_job() {
            finish(&mut w.searches);
        }
        now += 50;
        w.tick(now + 50);
    }
    assert!(w.people["a"].position.x > 2.);
    assert!(messages(&mut w).is_empty());
    w.event("b", "follow-cancel", &json!({"followerSessionId":"a"}), now + 51);
    let m = messages(&mut w);
    assert_eq!(m[0].1["payload"], json!({"status":"cancelled","targetSessionId":"b"}));
    assert_eq!(m[1].1["payload"], json!({"followerSessionId":"a","reason":"cancelled"}));
    assert!(w.people["a"].travel.is_none());
}

fn chase_walking_target(event: &str) {
    const LATENCY_MS: u64 = 150;
    const DURATION_MS: u64 = 10_000;
    let mut w = office();
    Arc::make_mut(&mut w.map).width = 180.;
    w.searches.manual_worker();
    w.event("a", event, &json!({"targetSessionId":"b"}), 0);
    let mut running = Some((LATENCY_MS, w.searches.start_job().unwrap()));
    let mut renewals = 0;
    let mut previous = w.people["a"].position.x;
    // At equal walking speed with a 12 m head start, neither reference
    // route can run out between renewals. Only the initial search waits.
    for now in (TICK_INTERVAL_MS..=DURATION_MS).step_by(TICK_INTERVAL_MS as usize) {
        w.event("b", "input", &json!({"x":1,"z":0}), now);
        if running.as_ref().is_some_and(|(due, _)| *due == now) {
            let (_, finish) = running.take().unwrap();
            finish(&mut w.searches);
        }
        w.tick(now);
        if let Some(finish) = w.searches.start_job() {
            assert!(running.is_none());
            running = Some((now + LATENCY_MS, finish));
            renewals += 1;
        }
        let x = w.people["a"].position.x;
        if now >= LATENCY_MS {
            assert!(x > previous, "{event} stopped at {x} after {now} ms");
        } else {
            assert_eq!(x, previous);
        }
        previous = x;
    }
    assert!(renewals >= 15);
    assert!((w.people["b"].position.x - 63.).abs() < 1e-6);
    assert!(w.people["a"].travel.is_some());
}

#[test]
fn follower_keeps_walking_with_150_ms_search_latency() {
    chase_walking_target("follow-player");
}

#[test]
fn visitor_keeps_walking_with_150_ms_search_latency() {
    chase_walking_target("auto-move-to-player");
}

#[test]
fn follow_waits_for_its_own_cancelled_journey_to_release_the_worker() {
    let mut w = office();
    w.searches.manual_worker();
    w.event("a", "auto-move", &json!({"x":-8,"z":6}), 0);
    let old = w.searches.start_job().unwrap();
    w.event("a", "auto-move-cancel", &Value::Null, 499);
    w.event("a", "follow-player", &json!({"targetSessionId":"b"}), 500);
    let notices = messages(&mut w);
    assert_eq!(notices.iter().map(|(_, frame)| frame["payload"]["status"].as_str().unwrap()).collect::<Vec<_>>(), ["cancelled", "started"]);
    assert!(w.searches.start_job().is_none());
    old(&mut w.searches);
    w.tick(550);
    let follow = w.searches.start_job().expect("retry the admitted approach on the next tick");
    follow(&mut w.searches);
    w.tick(600);
    let notices = messages(&mut w);
    assert_eq!(notices.len(), 1);
    assert_eq!(notices[0].0, "b");
    assert_eq!(notices[0].1["event"], "follow-alert");
    assert!(w.people["a"].position.x > -12.);
}

#[test]
fn mixed_command_flood_coalesces_to_last_trip_without_starving_another_person() {
    let mut w = office();
    let (tx, rx) = std::sync::mpsc::sync_channel(128);
    w.observe_search_times(tx);
    for n in 0..500 {
        w.event("a", "auto-move", &json!({"x":-10,"z":7,"requestId":format!("old{n}")}), 0);
        w.event("a", "follow-player", &json!({"targetSessionId":"b"}), 0);
    }
    w.event("b", "auto-move", &json!({"x":1,"z":6,"requestId":"other"}), 0);
    w.event("a", "auto-move", &json!({"x":-6,"z":6,"requestId":"latest"}), 0);
    assert_eq!(w.people["a"].next_search_ms, 500);
    // Keep the simulated clock below the flooder's 500 ms admission time
    // while the OS schedules the worker, even on a busy CI machine.
    let mut now = TICK_INTERVAL_MS;
    let deadline = Instant::now() + Duration::from_secs(4);
    loop {
        w.tick(now);
        let frames = messages(&mut w);
        if !frames.is_empty() {
            assert_eq!(frames.len(), 1);
            assert_eq!(frames[0].0, "b");
            assert_eq!(frames[0].1["payload"]["status"], "started");
            assert_eq!(frames[0].1["payload"]["requestId"], "other");
            break;
        }
        assert!(Instant::now() < deadline, "the second person's route never ran");
        thread::sleep(Duration::from_millis(2));
    }
    assert_eq!(until(&mut w, &mut now, "auto-move-status", "arrived")["requestId"], "other");
    assert_eq!(until(&mut w, &mut now, "auto-move-status", "started")["requestId"], "latest");
    assert!(now >= 500);
    until(&mut w, &mut now, "auto-move-status", "arrived");
    assert!((w.people["a"].position.x + 6.).abs() < 0.05);
    assert!(rx.try_iter().count() <= 3);
}

#[test]
fn restroom_requires_saved_status_and_reserves_distinct_floor_without_mounting() {
    let mut w = office();
    Arc::make_mut(&mut w.map).restrooms.push(office_rules::zones::VoiceZone { id: "wc".into(), x: -6., z: -6., width: 4., depth: 4. });
    w.event("a", "auto-move-to-restroom", &json!({"requestId":"wc"}), 0);
    assert_eq!(messages(&mut w)[0].1["payload"]["reason"], "no-way");
    assert!(!w.event("a", "auto-move-to-restroom", &json!({"x":0}), 0).is_empty());
    for id in ["a", "b"] {
        assert!(w.restore(id, &json!({"status":"toilet"})));
        w.event(id, "auto-move-to-restroom", &json!({}), 0);
    }
    let mut arrived = 0;
    for now in (50..5000).step_by(50) {
        thread::sleep(Duration::from_millis(2));
        w.tick(now);
        assert!(w.people.values().all(|p| !p.riding_horse));
        arrived += messages(&mut w).iter().filter(|(_, m)| m["payload"]["status"] == "arrived").count();
        if arrived == 2 {
            break;
        }
    }
    assert_eq!(arrived, 2);
    for p in w.people.values() {
        assert!((p.position.x + 6.).abs() < 2. && (p.position.z + 6.).abs() < 2.);
    }
    assert!(super::super::progress::distance(w.people["a"].position, w.people["b"].position) >= 0.89);
}

#[test]
fn follow_refusal_never_alerts_an_inaccessible_person() {
    let mut w = office();
    let barrier =
        office_rules::collision::BlockerGrid::new(vec![office_rules::collision::Blocker { x: -6., z: 0., width: 0.5, depth: 60., ..Default::default() }]);
    let map = Arc::make_mut(&mut w.map);
    map.ghost = barrier.clone();
    map.fixed = barrier;
    let mut now = 0;
    w.event("a", "follow-player", &json!({"targetSessionId":"b"}), now);
    assert_eq!(messages(&mut w)[0].1["payload"]["status"], "started");
    assert_eq!(until(&mut w, &mut now, "follow-status", "unreachable")["targetSessionId"], "b");
    assert!(w.people["a"].travel.is_none());
    w.tick(now + 500);
    assert!(messages(&mut w).is_empty());
}

#[test]
fn place_replacement_and_an_established_target_leaving_clean_up_the_current_owner() {
    let mut w = office();
    w.event("a", "auto-move", &json!({"x":-7,"z":6,"requestId":"first"}), 0);
    w.event("a", "auto-move", &json!({"x":-3,"z":6,"requestId":"second"}), 10);
    let mut now = 500;
    w.tick(now);
    assert_eq!(until(&mut w, &mut now, "auto-move-status", "started")["requestId"], "second");
    assert!(w.people["a"].riding_horse);
    w.event("a", "auto-move-cancel", &json!({}), now);
    assert_eq!(messages(&mut w)[0].1["payload"]["requestId"], "second");
    assert!(!w.people["a"].riding_horse);
    now += 500;
    w.event("a", "follow-player", &json!({"targetSessionId":"b"}), now);
    until(&mut w, &mut now, "follow-alert", "");
    w.remove("b");
    assert_eq!(messages(&mut w)[0].1["payload"]["status"], "target-left");
    let before = w.people["a"].position;
    w.tick(now + 50);
    assert_eq!(w.people["a"].position, before);
    assert!(w.people["a"].travel.is_none());
}

#[test]
fn route_out_of_a_small_closed_area_recovers_once_then_retries() {
    use office_rules::collision::{Blocker, BlockerGrid};
    let mut w = office();
    let walls = BlockerGrid::new(
        [(-14., 6., 0.3, 4.), (-10., 6., 0.3, 4.), (-12., 4., 4., 0.3), (-12., 8., 4., 0.3)]
            .into_iter()
            .map(|(x, z, width, depth)| Blocker { x, z, width, depth, ..Default::default() })
            .collect(),
    );
    let map = Arc::make_mut(&mut w.map);
    map.fixed = walls.clone();
    map.ghost = walls;
    let mut now = 0;
    w.event("a", "auto-move", &json!({"x":-5,"z":6}), now);
    assert_eq!(until(&mut w, &mut now, "moved-aside", "")["why"], "shut-in");
    until(&mut w, &mut now, "auto-move-status", "arrived");
    assert!((w.people["a"].position.x + 5.).abs() < 0.05);
}

#[test]
fn initial_follow_retries_a_stale_start_but_worker_timeout_ends_it_without_an_alert() {
    let mut w = office();
    w.searches.search_timeout = Duration::ZERO;
    w.event("a", "follow-player", &json!({"targetSessionId":"b"}), 0);
    assert_eq!(messages(&mut w)[0].1["payload"]["status"], "started");
    // Even an already delivered timeout is stale once the start changes.
    w.people.get_mut("a").unwrap().position.x += 1.;
    w.tick(50);
    assert!(w.people["a"].travel.is_some());
    assert!(messages(&mut w).is_empty());
    let mut now = 500;
    w.tick(now);
    assert_eq!(until(&mut w, &mut now, "follow-status", "unreachable"), json!({"status":"unreachable","targetSessionId":"b"}));
    assert!(w.people["a"].travel.is_none());
    w.tick(now + 500);
    assert!(messages(&mut w).is_empty());
}

#[test]
fn stopping_a_follow_ends_it_for_both_people_and_later_input_cannot_revive_it() {
    let mut w = office();
    w.people.get_mut("a").unwrap().position.x = -2.;
    w.event("a", "follow-player", &json!({"targetSessionId":"b"}), 0);
    assert_eq!(messages(&mut w)[1].1["event"], "follow-alert");
    w.event("a", "follow-stop", &json!({}), 1);
    let m = messages(&mut w);
    assert_eq!(m[0].1["payload"], json!({"status":"stopped","targetSessionId":"b"}));
    assert_eq!(m[1].1["payload"], json!({"reason":"stopped","followerSessionId":"a"}));
    w.event("b", "input", &json!({"x":1,"z":0}), 5);
    for now in (50..1200).step_by(50) {
        w.tick(now);
    }
    assert!(w.people["b"].position.x > 2.);
    assert_eq!(w.people["a"].position.x, -2.);
    assert!(w.people["a"].travel.is_none());
}
