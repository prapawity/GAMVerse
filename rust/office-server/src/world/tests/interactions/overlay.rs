use super::*;

#[test]
fn a_vehicle_parked_after_search_invalidates_both_mailbox_and_already_walking_routes() {
    for already_walking in [false, true] {
        let mut w = office();
        join(&mut w, "a", -12., -7.);
        join(&mut w, "d", 0., -8.);
        let immutable = w.map.clone();
        w.event("a", "auto-move", &json!({"x":12,"z":-7,"requestId":"detour"}), 0);
        work(&mut w);
        if already_walking {
            w.tick(50);
            assert!(w.people["a"].riding_horse);
            assert_eq!(events(&mut w, "a", "auto-move-status")[0]["status"], "started");
        }
        let before = w.position("a");
        mount(&mut w, "d");
        w.event("d", "vehicle", &json!(""), 51);
        assert!(!walkable(&w, 0., -7.));
        w.tick(100);
        assert_eq!(w.position("a"), before);
        assert!(!w.people["a"].riding_horse);
        assert!(events(&mut w, "a", "auto-move-status").is_empty());
        assert!(w.searches.start_job().is_none(), "shared half-second limiter still applies");
        w.tick(500);
        work(&mut w);
        let mut detour = 0.0_f64;
        for t in (550..=3500).step_by(50) {
            w.tick(t);
            let at = w.people["a"].position;
            detour = detour.max((at.z + 7.).abs());
            assert!(walkable(&w, at.x, at.z));
        }
        assert!(detour > 0.35);
        assert!((w.people["a"].position.x - 12.).abs() < 0.035);
        let status = events(&mut w, "a", "auto-move-status");
        assert_eq!(status.last().expect("final reply")["status"], "arrived");
        assert_eq!(status.len(), if already_walking { 1 } else { 2 });
        assert!(Arc::ptr_eq(&w.map, &immutable));
    }
}

#[test]
fn stale_follow_does_not_alert_until_a_new_route_goes_around_the_mount() {
    let mut w = office();
    join(&mut w, "f", -12., -7.);
    join(&mut w, "t", 12., -7.);
    join(&mut w, "d", 0., -8.);
    w.event("f", "follow-player", &json!({"targetSessionId":"t"}), 0);
    work(&mut w);
    mount(&mut w, "d");
    w.event("d", "vehicle", &json!(""), 1);
    w.tick(50);
    assert!(events(&mut w, "t", "follow-alert").is_empty());
    assert_eq!(w.position("f"), Some((-12., -7.)));
    w.tick(500);
    work(&mut w);
    w.tick(550);
    assert_eq!(events(&mut w, "t", "follow-alert").len(), 1);
    assert!(w.people["f"].position.x > -12.);
}

#[test]
fn six_checks_per_tick_and_the_next_tick_starts_after_the_last_check() {
    let mut w = office();
    join(&mut w, "d", -2., -10.);
    for i in 0..10 {
        let id = format!("w{i}");
        join(&mut w, &id, -12., i as f64 + 12.);
        w.event(&id, "auto-move", &json!({"x":12,"z":i+12}), 0);
        work(&mut w);
    }
    mount(&mut w, "d");
    w.event("d", "vehicle", &json!(""), 1);
    let started = |w: &World| w.people.values().filter(|p| p.riding_horse).count();
    w.tick(50);
    assert_eq!(started(&w), 6);
    // Mount again from the step-out point and immediately park there.
    // The six active routes are dirty too, but must not starve the last four.
    let revision = w.vehicles.revision;
    mount(&mut w, "d");
    w.event("d", "vehicle", &json!(""), 51);
    assert!(w.vehicles.revision > revision);
    w.tick(100);
    assert_eq!(started(&w), 10);
}

#[test]
fn parking_commits_even_sub_millimetre_motion_to_collision() {
    let mut w = driver();
    w.tick(50);
    let revision = w.vehicles.revision;
    let north_edge = -10. + 2.2 / 2. + w.map.radius_m;
    let probe = north_edge + 0.00025;
    assert!(walkable(&w, -2., probe));
    w.event("d", "input", &json!({"x":0,"z":0.0005}), 51);
    w.tick(100);
    assert!(w.people["d"].position.z > -10.);
    assert_eq!(w.vehicles.revision, revision);
    w.event("d", "vehicle", &json!(""), 101);
    assert!(!w.people["d"].mount.driving());
    assert!(!walkable(&w, -2., probe));
}
