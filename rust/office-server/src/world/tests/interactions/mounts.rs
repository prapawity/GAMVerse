use super::*;

#[test]
fn moving_and_parked_mounts_block_other_people_and_a_swap_retires_the_old_holder() {
    let mut w = driver();
    assert_eq!(w.position("d"), Some((-2., -10.)));
    assert_eq!(w.people["d"].vehicle.x, 0.);
    assert!(!walkable(&w, 0., -10.));
    let geometry = w.map.clone();
    drive(&mut w);
    assert!(Arc::ptr_eq(&geometry, &w.map));
    assert!(walkable(&w, 0., -10.));
    assert!(!walkable(&w, -7.25, -10.));
    join(&mut w, "b", -10., -10.);
    w.event("b", "vehicle-interact", &json!({"propId":"horse"}), 250);
    assert_eq!(events(&mut w, "b", "vehicle-interact-status"), [json!({"status":"occupied"})]);
    w.event("d", "input", &json!({"x":0,"z":0}), 250);
    w.event("d", "vehicle-interact", &json!(""), 250);
    assert_eq!(events(&mut w, "d", "vehicle-exited"), [json!({})]);
    let p = &w.people["d"];
    assert_eq!(p.mount.prop.as_deref(), Some("horse"));
    assert!(!p.mount.driving());
    assert!((p.position.x + 7.25 - 1.47).abs() < 1e-8);
    assert!(!walkable(&w, -7.25, -10.));
    w.event("b", "input", &json!({"x":1,"z":0}), 250);
    for t in (300..=700).step_by(50) {
        w.tick(t);
    }
    assert!(w.people["b"].position.x < -8.59);
    mount(&mut w, "b");
    assert!(w.people["d"].mount.prop.is_none());
    assert_eq!(w.people["b"].vehicle.x, -7.25);
    assert_eq!(w.people["b"].rotation, -std::f64::consts::FRAC_PI_2);
    w.remove("d");
    assert!(!walkable(&w, -7.25, -10.));
    w.remove("b");
    assert!(!walkable(&w, 0., -10.));
    assert!(walkable(&w, -7.25, -10.));
}

#[test]
fn driver_drop_and_away_freeze_the_vehicle_return_preserves_it_and_permanent_leave_resets_it() {
    let mut w = driver();
    drive(&mut w);
    let position = w.position("d");
    join(&mut w, "other", -10., -10.);
    for away in [false, true] {
        if away {
            w.away("d");
        } else {
            w.drop_input("d");
        }
        w.event("d", "vehicle", &json!(""), 300);
        w.tick(350);
        assert_eq!(w.position("d"), position);
        assert!(w.people["d"].mount.driving());
        w.event("other", "vehicle-interact", &json!({"propId":"horse"}), 350);
        assert_eq!(events(&mut w, "other", "vehicle-interact-status"), [json!({"status":"occupied"})]);
        assert!(!walkable(&w, -7.25, -10.));
        assert!(w.restore("d", &json!({})));
        w.tick(400);
        assert_eq!(w.position("d"), position);
        assert!(w.people["d"].mount.driving());
        assert_eq!(w.people["d"].vehicle.x, -7.25);
    }
    w.event("d", "input", &json!({"x":-1,"z":0}), 500);
    w.tick(550);
    assert!(w.people["d"].position.x < -8.);
    w.remove("d");
    assert!(!walkable(&w, 0., -10.));
    assert!(walkable(&w, -8.3, -10.));
}

#[test]
fn takeover_checks_spawn_after_reverting_driven_or_parked_poses() {
    for parked in [true, false] {
        let mut w = driver();
        drive(&mut w);
        if parked {
            w.event("d", "vehicle", &json!(""), 250);
        }
        let place = w.position("d");
        assert!(w.join("new", Some("d"), &json!({"username":"d"}), &json!({}), 300));
        assert_eq!(w.position("new"), place);
        assert!(w.people["new"].mount.prop.is_none());
        assert!(!walkable(&w, 0., -10.));
        assert!(walkable(&w, -7.25, -10.));
    }
}

#[test]
fn a_vehicle_blocks_spawns_and_recovers_bystanders_without_displacing_the_driver() {
    let mut w = driver();
    join(&mut w, "spawn", 0., -10.);
    assert_ne!(w.position("spawn"), Some((0., -10.)));
    join(&mut w, "b", -7.25, -10.);
    drive(&mut w);
    w.event("d", "input", &json!({"x":0,"z":0}), 251);
    w.tick(550);
    assert_eq!(events(&mut w, "b", "moved-aside"), [json!({"why":"placed"})]);
    let b = &w.people["b"];
    assert!(walkable(&w, b.position.x, b.position.z));
    assert_eq!(w.people["d"].vehicle.x, -7.25);
    assert!(!walkable(&w, -7.25, -10.));
    w.event("d", "ghost-mode", &json!({"enabled":false}), 550);
    assert_eq!(w.people["d"].position.x as f32, -7.25);
}

#[test]
fn occupied_beats_too_far_and_unknown_or_legacy_vehicles_cannot_mount() {
    let mut map = fixture();
    let mut legacy = map.vehicles[0].clone();
    legacy.id = "car".into();
    legacy.vehicle_id = "car-sedan".into();
    legacy.position.x = 10.;
    legacy.drivable = false;
    map.vehicles.push(legacy);
    let mut w = World::new(map);
    join(&mut w, "a", 8., -10.);
    for prop in ["car", "unknown", "horse"] {
        w.event("a", "vehicle-interact", &json!({"propId":prop}), 0);
    }
    assert_eq!(events(&mut w, "a", "vehicle-interact-status"), [json!({"status":"too-far"})]);
    assert!(!w.people["a"].mount.driving());
    assert!(!walkable(&w, 10., -10.));
    join(&mut w, "b", -3.6, -10.);
    mount(&mut w, "b");
    w.event("a", "vehicle-interact", &json!({"propId":"horse"}), 100);
    assert_eq!(events(&mut w, "a", "vehicle-interact-status"), [json!({"status":"occupied"})]);
}

#[test]
fn a_driver_cannot_steer_through_a_second_vehicle_even_in_the_same_stop() {
    let mut map = fixture();
    let mut next = map.vehicles[0].clone();
    next.position.x = -7.;
    next.id = "next".into();
    map.vehicles.push(next);
    let mut w = World::new(map);
    join(&mut w, "d", -2., -10.);
    mount(&mut w, "d");
    w.event("d", "input", &json!({"x":-1,"z":0,"sprint":true}), 0);
    for t in (50..=450).step_by(50) {
        w.tick(t);
    }
    assert!(w.people["d"].position.x >= -7. + 0.45 + 0.48);
    assert!(w.people["d"].position.x < -5.);
    assert!(w.people["d"].mount.driving());
    assert!(events(&mut w, "d", "ghost-mode-hint").is_empty());
}

#[test]
fn taking_a_different_mount_reverts_the_previous_one_to_its_placed_pose() {
    let mut map = fixture();
    let mut next = map.vehicles[0].clone();
    next.position.x = -5.;
    next.position.z = -8.;
    next.id = "next".into();
    map.vehicles.push(next);
    let mut w = World::new(map);
    join(&mut w, "d", -2., -10.);
    mount(&mut w, "d");
    drive(&mut w);
    w.event("d", "vehicle", &json!(""), 251);
    assert!(walkable(&w, 0., -10.));
    w.event("d", "vehicle-interact", &json!({"propId":"next"}), 252);
    assert_eq!(w.people["d"].mount.prop.as_deref(), Some("next"));
    assert!(!walkable(&w, 0., -10.));
    assert!(walkable(&w, -7.25, -10.));
}

#[test]
fn when_all_directional_exits_cross_walls_an_accessible_spawn_is_used() {
    let mut w = driver();
    let wall = Blocker { x: -2., z: -10., width: 0.1, depth: 0.1, ..Default::default() };
    let map = Arc::make_mut(&mut w.map);
    map.ghost = BlockerGrid::new(vec![wall.clone()]);
    map.fixed = BlockerGrid::new(vec![wall]);
    w.event("d", "vehicle", &json!(""), 50);
    assert_eq!(events(&mut w, "d", "vehicle-exited"), [json!({})]);
    assert_eq!(w.position("d"), Some((0., 0.)));
    assert_eq!(w.people["d"].vehicle.x, -2.);
}

#[test]
fn jumping_is_suppressed_while_seated_driving_or_on_a_journey_horse() {
    let mut w = driver();
    join(&mut w, "s", 0., 11.);
    join(&mut w, "r", -18., 10.);
    assert!(w.take_seat("s", 0));
    w.event("r", "auto-move", &json!({"x":-5,"z":10}), 0);
    work(&mut w);
    w.tick(50);
    assert!(w.people["r"].riding_horse);
    for id in ["d", "s", "r"] {
        w.event(id, "jump", &json!(true), 51);
    }
    assert!(w.take_broadcasts().is_empty());
    w.event("s", "stand", &json!({}), 52);
    w.event("d", "vehicle", &json!(""), 52);
    w.event("r", "auto-move-cancel", &json!({}), 52);
    for id in ["d", "s", "r"] {
        w.event(id, "jump", &json!(true), 53);
        assert_eq!(w.take_broadcasts(), [json!({"type":"event","event":"player-jump","payload":{"sessionId":id}})]);
    }
}

#[test]
fn accepted_vehicle_entry_ends_dance_and_looping_gesture() {
    for signal in ["dance", "gesture"] {
        let mut w = office();
        join(&mut w, "d", -2., -10.);
        w.event("d", signal, &if signal == "dance" { json!({"toggle":true}) } else { json!({"id":"read"}) }, 0);
        w.event("d", "thing", &json!({"id":"coffee"}), 0);
        assert!(w.people["d"].signals.dancing || w.people["d"].signals.gesture == "read");
        mount(&mut w, "d");
        assert!(!w.people["d"].signals.dancing);
        assert!(w.people["d"].signals.gesture.is_empty());
        assert_eq!(w.people["d"].signals.gesture_started_ms, 0.);
        assert_eq!(w.people["d"].signals.thing, "coffee");
    }
}
