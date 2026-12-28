use super::*;

#[test]
fn place_and_visit_travel_keep_manual_mount_and_use_driver_speed_even_on_double_click() {
    for command in ["auto-move", "auto-move-to-player"] {
        let mut w = driver();
        join(&mut w, "target", -20., -10.);
        let (payload, speed) =
            if command == "auto-move" { (json!({"x":-15,"z":-10,"doubleClick":true}), 63.) } else { (json!({"targetSessionId":"target"}), 21.) };
        w.event("d", command, &payload, 0);
        work(&mut w);
        w.tick(50);
        let p = &w.people["d"];
        assert!(!p.riding_horse);
        assert!((hypot(p.position.x + 2., p.position.z + 10.) - speed * 0.05).abs() < 1e-6);
        for t in (100..=1500).step_by(50) {
            w.tick(t);
        }
        assert_eq!(events(&mut w, "d", "auto-move-status").last().expect("arrival")["status"], "arrived");
        assert!(w.people["d"].mount.driving());
        assert_eq!(w.people["d"].vehicle.x, w.people["d"].position.x as f32);
    }
}

#[test]
fn an_impossible_drive_exits_and_retries_on_foot_and_no_landing_keeps_the_driver() {
    let mut w = driver();
    w.event("d", "auto-move", &json!({"x":100,"z":1}), 0);
    work(&mut w);
    w.tick(50);
    assert_eq!(events(&mut w, "d", "vehicle-exited"), [json!({})]);
    assert!(!w.people["d"].mount.driving());
    w.tick(500);
    work(&mut w);
    w.tick(550);
    assert_eq!(events(&mut w, "d", "auto-move-status")[0]["reason"], "outside");
    let mut w = driver();
    Arc::make_mut(&mut w.map).fixed = BlockerGrid::new(vec![Blocker { x: 0., z: 0., width: 65., depth: 65., ..Default::default() }]);
    w.event("d", "sit", &json!({"seatId":SEAT,"requestId":"blocked"}), 0);
    assert_eq!(events(&mut w, "d", "auto-move-status"), [json!({"status":"blocked","reason":"in-the-way","requestId":"blocked","aim":"seat"})]);
    assert!(w.people["d"].mount.driving());
    assert_eq!(w.position("d"), Some((-2., -10.)));
    assert!(w.searches.start_job().is_none());
}

#[test]
fn requesting_a_seat_dismounts_before_the_search_and_legacy_chair_messages_do_nothing() {
    let mut w = driver();
    w.event("d", "rollingChair", &json!({"seated":true}), 0);
    assert!(w.people["d"].mount.driving());
    ask(&mut w, "d", 0);
    assert!(!w.people["d"].mount.driving());
    assert_eq!(events(&mut w, "d", "vehicle-exited"), [json!({})]);
    for t in (50..=3000).step_by(50) {
        w.tick(t);
    }
    assert_eq!(w.people["d"].sitting.as_deref(), Some(SEAT));
    assert_eq!(w.people["d"].mount.prop.as_deref(), Some("horse"));
    assert!(!walkable(&w, -2., -10.));
}

#[test]
fn manual_drivers_cannot_follow_and_pedestrians_follow_at_driving_speed() {
    let mut w = driver();
    join(&mut w, "f", -16., -10.);
    w.event("d", "follow-player", &json!({"targetSessionId":"f"}), 0);
    assert_eq!(events(&mut w, "d", "follow-status"), [json!({"status":"unavailable","targetSessionId":"f"})]);
    w.tick(50);
    w.event("f", "follow-player", &json!({"targetSessionId":"d"}), 50);
    work(&mut w);
    w.tick(100);
    assert!((w.people["f"].position.x + 14.95).abs() < 1e-7);
    assert_eq!(events(&mut w, "d", "follow-alert").len(), 1);
    w.event("f", "vehicle", &json!(""), 101);
    let at = w.position("f");
    w.tick(150);
    assert_eq!(w.position("f"), at);
    assert!(w.people["f"].travel.is_some());
    w.event("d", "input", &json!({"x":1,"z":0}), 200);
    w.tick(250);
    w.tick(550);
    work(&mut w);
    w.tick(600);
    assert_ne!(w.position("f"), at);
}

#[test]
fn cancelling_a_seat_walk_by_entering_a_mount_fences_the_unfinished_search() {
    let mut w = office();
    join(&mut w, "d", -2., -10.);
    w.event("d", "sit", &json!({"seatId":SEAT,"requestId":"stale"}), 0);
    let finish = w.searches.start_job().expect("running search");
    w.event("d", "vehicle-interact", &json!({"propId":"horse"}), 1);
    assert_eq!(events(&mut w, "d", "auto-move-status"), [json!({"status":"cancelled","requestId":"stale","aim":"seat"})]);
    finish(&mut w.searches);
    w.tick(50);
    assert!(w.people["d"].mount.driving());
    assert!(w.people["d"].sitting.is_none());
    assert!(w.people["d"].travel.is_none());
}

#[test]
fn a_walk_only_doorway_makes_a_driver_park_then_finish_on_foot() {
    let mut map = fixture();
    // The 0.8 m opening at z=-10 admits a walker but not a driver.
    let walls = vec![
        Blocker { x: -10., z: -20.2, width: 0.3, depth: 19.6, ..Default::default() },
        Blocker { x: -10., z: 10.2, width: 0.3, depth: 39.6, ..Default::default() },
    ];
    map.fixed = BlockerGrid::new(walls.clone());
    map.ghost = BlockerGrid::new(walls);
    let mut w = World::new(map);
    w.searches.manual_worker();
    join(&mut w, "d", -2., -10.);
    mount(&mut w, "d");
    w.event("d", "auto-move", &json!({"x":-22,"z":-10,"requestId":"door"}), 0);
    work(&mut w);
    w.tick(50);
    assert_eq!(events(&mut w, "d", "vehicle-exited"), [json!({})]);
    assert!(!w.people["d"].mount.driving());
    w.tick(500);
    work(&mut w);
    for t in (550..=3000).step_by(50) {
        w.tick(t);
    }
    let replies = events(&mut w, "d", "auto-move-status");
    assert_eq!(replies.len(), 2, "{replies:?}");
    assert_eq!(replies[0]["status"], "started");
    assert_eq!(replies[1]["status"], "arrived");
    assert_eq!(replies[1]["requestId"], "door");
    assert!(w.people["d"].position.x < -21.);
    assert!(!walkable(&w, -2., -10.));
}

#[test]
fn entering_a_mount_stops_an_established_follow_and_notifies_both_people() {
    let mut w = office();
    join(&mut w, "a", -2., -10.);
    join(&mut w, "b", -4., -10.);
    w.event("a", "follow-player", &json!({"targetSessionId":"b"}), 0);
    assert_eq!(events(&mut w, "b", "follow-alert").len(), 1);
    mount(&mut w, "a");
    w.tick(50);
    let messages = w.take_directed();
    assert!(messages.iter().any(|(id, event)| id == "a" && event["event"] == "follow-status" && event["payload"]["status"] == "target-left"), "{messages:?}");
    assert!(messages.iter().any(|(id, event)| id == "b" && event["event"] == "follow-ended" && event["payload"]["reason"] == "target-left"), "{messages:?}");
    assert!(w.people["a"].travel.is_none());
    assert!(w.people["a"].mount.driving());
}

#[test]
fn refused_and_pending_journeys_keep_signals_until_route_acceptance() {
    for signal in ["dance", "gesture"] {
        let mut w = office();
        join(&mut w, "a", -12., 6.);
        w.event("a", signal, &if signal == "dance" { json!({"toggle":true}) } else { json!({"id":"read"}) }, 0);
        let retained = |w: &World| if signal == "dance" { w.people["a"].signals.dancing } else { w.people["a"].signals.gesture == "read" };
        assert!(retained(&w));
        w.event("a", "auto-move-to-player", &json!({"targetSessionId":"missing"}), 0);
        assert!(retained(&w), "refused {signal}");
        w.event("a", "auto-move", &json!({"x":-6,"z":6}), 500);
        assert!(retained(&w), "pending {signal}");
        work(&mut w);
        w.tick(550);
        assert!(!w.people["a"].signals.dancing);
        assert!(w.people["a"].signals.gesture.is_empty());
    }
}
