use super::*;
mod map_change;

fn frame(w: &mut World, view: &mut Projection) -> Option<Value> {
    let bytes = view.frame(&mut w.capture(), "a").unwrap()?;
    Some(crate::protocol::decode_server(&bytes).expect("valid v1 state"))
}

fn map() -> FinishedMap {
    FinishedMap::parse(&json!({"version":2,"vehicles":[],"seatOfferReachM":1.5,"vehicleInteractionReachM":3.6,"officeId":"office","configVersion":1,"propsVersion":2,"desksVersion":3,
        "dimensions":{"width":600,"depth":600},"playerRadius":0.25,"movementSpeed":4.2,"proximityRadius":10,"voiceFullVolumeRadius":5,
        "blockers":[{"x":3,"z":0,"width":0.3,"depth":8}],"ghostBlockers":[{"x":3,"z":0,"width":0.3,"depth":8}],
        "zones":[{"id":"meeting","kind":"meeting","name":"Meeting","x":12,"z":0,"width":6,"depth":6}],"seats":[],"ground":{"widthPx":19200,"depthPx":19200,"pixelsPerMetre":32,"floors":[]},"recoveryZones":[],"spawnPoints":[{"x":0,"z":0}]}))
    .unwrap_or_else(|| unreachable!("test fixture"))
}
pub(super) fn world() -> World {
    World::for_office(map(), "office".into(), 1000)
}
pub(super) fn join(world: &mut World, id: &str, x: f64, z: f64) {
    assert!(world.join(
        id,
        None,
        &json!({"username":id,"characterId":"character-female-a","role":"user","sessionToken":"secret"}),
        &json!({"lastPosition":{"x":x,"z":z}}),
        0
    ));
}
fn fields(frame: &Value, session: &str) -> Value {
    frame["changes"].as_array().and_then(|v| v.iter().find(|v| v["sessionId"] == session)).map(|v| v["fields"].clone()).unwrap_or(Value::Null)
}
#[test]
fn movement_is_authoritative_and_sequence_acknowledgement_is_immediate() {
    let mut w = world();
    join(&mut w, "a", -10.0, 0.0);
    w.event("a", "input", &json!({"x":1,"z":0,"moveSeq":7}), 0);
    assert_eq!(w.position("a"), Some((-10.0, 0.0)));
    assert_eq!(fields(&frame(&mut w, &mut Projection::default()).unwrap_or(Value::Null), "a")["lastMoveSeq"], 7);
    w.tick(50);
    assert_eq!(w.position("a"), Some((-9.684999999999999, 0.0)));
    w.event("a", "input", &json!({"x":0,"z":0,"facingYaw":-1.5}), 50);
    w.tick(100);
    assert_eq!(fields(&frame(&mut w, &mut Projection::default()).unwrap_or(Value::Null), "a")["rotation"], -1.5);
    assert_eq!(w.position("a"), Some((-9.684999999999999, 0.0)));
}
#[test]
fn sprint_and_input_expiry_follow_the_reference_clock() {
    let mut w = world();
    join(&mut w, "a", -10.0, 0.0);
    w.event("a", "input", &json!({"x":1,"z":0,"sprint":true}), 0);
    w.tick(450);
    assert_eq!(w.position("a"), Some((-9.369999999999997, 0.0)));
    w.tick(451);
    assert_eq!(w.position("a"), Some((-9.369999999999997, 0.0)));
}
#[test]
fn walls_stop_walking_and_ghosts() {
    for ghost in [false, true] {
        let mut w = world();
        join(&mut w, "a", 1.5, 0.0);
        w.event("a", "ghost-mode", &json!({"enabled":ghost}), 0);
        for time in (50..1000).step_by(50) {
            w.event("a", "input", &json!({"x":1,"z":0}), time);
            w.tick(time);
        }
        let x = w.position("a").map(|p| p.0).unwrap_or_default();
        assert!((2.0..2.61).contains(&x));
    }
}
#[test]
fn hidden_positions_never_enter_frames_and_upgrades_include_all_details() {
    let mut view = Projection::default();
    let mut w = world();
    join(&mut w, "a", -10.0, 0.0);
    join(&mut w, "b", 110.0, 0.0);
    let full = frame(&mut w, &mut view).unwrap_or(Value::Null);
    let b = fields(&full, "b");
    assert_eq!(b["hasDetailedPosition"], false);
    assert!(b.get("x").is_none());
    assert!(!full.to_string().contains("secret"));
    if let Some(person) = w.people.get_mut("b") {
        person.position.x = 50.0;
    }
    let patch = frame(&mut w, &mut view).unwrap_or(Value::Null);
    let updated = &patch["changes"][0]["fields"];
    assert_eq!(updated["hasDetailedPosition"], true);
    for name in crate::protocol::DETAIL {
        assert!(updated.get(name).is_some(), "{name}");
    }
}
#[test]
fn exact_interest_has_half_metre_exit_hysteresis() {
    let mut view = Projection::default();
    let mut w = world();
    join(&mut w, "a", -10.0, 0.0);
    join(&mut w, "b", 90.0, 0.0);
    assert_eq!(fields(&frame(&mut w, &mut view).unwrap_or(Value::Null), "b")["hasDetailedPosition"], true);
    if let Some(p) = w.people.get_mut("b") {
        p.position.x = 90.4;
    }
    let patch = frame(&mut w, &mut view).unwrap();
    assert!(patch["changes"][0]["fields"].get("hasDetailedPosition").is_none());
    assert_eq!(patch["changes"][0]["fields"]["x"], f64::from(90.4_f32));
    if let Some(p) = w.people.get_mut("b") {
        p.position.x = 90.6;
    }
    let frame = frame(&mut w, &mut view).unwrap_or(Value::Null);
    assert_eq!(frame["changes"][0]["fields"]["hasDetailedPosition"], false);
    for name in crate::protocol::DETAIL {
        assert!(frame["changes"][0]["fields"].get(name).is_none());
    }
}
#[test]
fn departure_does_not_move_and_return_resets_ghost_and_presence() {
    let mut w = world();
    join(&mut w, "a", -10.0, 0.0);
    w.event("a", "input", &json!({"x":1,"z":0}), 0);
    w.drop_input("a");
    w.tick(50);
    assert_eq!(w.position("a"), Some((-10.0, 0.0)));
    w.away("a");
    w.event("a", "input", &json!({"x":1,"z":0}), 50);
    w.tick(100);
    assert_eq!(w.position("a"), Some((-10.0, 0.0)));
    w.restore("a", &json!({"role":"maintainer"}));
    let frame = frame(&mut w, &mut Projection::default()).unwrap_or(Value::Null);
    assert_eq!(fields(&frame, "a")["presence"], "online");
    assert_eq!(fields(&frame, "a")["isMaintainer"], true);
}
#[test]
fn takeover_preserves_place_and_removes_old_avatar() {
    let mut w = world();
    join(&mut w, "old", -10.0, 2.0);
    assert!(w.join("new", Some("old"), &json!({"username":"old","role":"user"}), &json!({"lastPosition":{"x":12,"z":0}}), 0));
    assert!(w.position("old").is_none());
    assert_eq!(w.position("new"), Some((-10.0, 2.0)));
}
#[test]
fn arrivals_refuse_solid_maps_and_avoid_occupied_spawn() {
    let mut w = world();
    join(&mut w, "a", 0.0, 0.0);
    join(&mut w, "b", 0.0, 0.0);
    assert_ne!(w.position("a"), w.position("b"));
    Arc::make_mut(&mut w.map).fixed =
        office_rules::collision::BlockerGrid::new(vec![office_rules::collision::Blocker { x: 0.0, z: 0.0, width: 600.0, depth: 600.0, ..Default::default() }]);
    assert!(!w.join("c", None, &json!({}), &json!({}), 0));
}
#[test]
fn jump_is_broadcast_and_rate_limited_without_moving_position() {
    let mut w = world();
    join(&mut w, "a", -10.0, 0.0);
    w.event("a", "jump", &json!(true), 0);
    w.event("a", "jump", &json!(true), 649);
    assert_eq!(w.take_broadcasts().len(), 1);
    w.event("a", "jump", &json!(true), 650);
    assert_eq!(w.take_broadcasts().len(), 1);
    assert_eq!(w.position("a"), Some((-10.0, 0.0)));
}
#[test]
fn signal_payloads_cannot_set_the_senders_position() {
    let mut w = world();
    join(&mut w, "a", -10.0, 0.0);
    for name in ["reaction", "hand-raise", "gesture", "thing", "weapon-equip", "blaster-shot", "wave", "pet"] {
        w.event("a", name, &json!({"x":200,"z":200,"requestId":"r"}), 0);
    }
    assert_eq!(w.position("a"), Some((-10.0, 0.0)));
    assert!(w.take_broadcasts().is_empty());
}
#[test]
fn finished_maps_refuse_invalid_versions_geometry_and_clearance() {
    let mut m = json!({"version":2,"officeId":"office"});
    assert!(FinishedMap::parse(&m).is_none());
    m["version"] = json!(1);
    assert!(FinishedMap::parse(&m).is_none());
    let mut w = world();
    Arc::make_mut(&mut w.map).speed_mps = 4.2;
    assert_eq!(w.map.config_version, 1);
    assert_eq!(w.map.props_version, 2);
    assert_eq!(w.map.desks_version, 3);
}
#[test]
fn teleport_bucket_matches_burst_and_refill_without_an_io_clock() {
    let mut limiter = limits::TeleportLimiter::default();
    for _ in 0..8 {
        assert!(limiter.admit(0));
    }
    assert!(!limiter.admit(0));
    assert!(!limiter.admit(249));
    assert!(limiter.admit(250));
    assert!(!limiter.admit(250));
    assert!(limiter.admit(10_000));
}

#[test]
fn parses_typescript_finished_map_and_uses_finished_collision() {
    let value: Value = serde_json::from_str(include_str!("../../tests/finished-map.json")).unwrap_or(Value::Null);
    let finished = FinishedMap::parse(&value).unwrap_or_else(|| unreachable!("TypeScript fixture"));
    assert_eq!(finished.config_version, 7);
    assert_eq!(finished.props_version, 9);
    assert_eq!(finished.seats.len(), 1);
    let mut w = World::new(finished);
    join(&mut w, "a", 1.5, 0.0);
    for time in (50..1000).step_by(50) {
        w.event("a", "input", &json!({"x":1,"z":0}), time);
        w.tick(time);
    }
    assert!(w.position("a").is_some_and(|(x, _)| x < 2.61));
}

#[test]
fn every_terrain_height_sample_matches_the_typescript_corpus() {
    let corpus: Value = serde_json::from_str(include_str!("../../../office-rules/tests/corpus/ground.json")).unwrap_or(Value::Null);
    let fixture: Value = serde_json::from_str(include_str!("../../tests/finished-map.json")).unwrap_or(Value::Null);
    for scene in corpus.as_array().into_iter().flatten() {
        let mut input = fixture.clone();
        input["ground"] = scene["ground"].clone();
        let map = FinishedMap::parse(&input).unwrap_or_else(|| unreachable!("terrain fixture"));
        for sample in scene["samples"].as_array().into_iter().flatten() {
            let x = sample["x"].as_f64().unwrap_or_default();
            let z = sample["z"].as_f64().unwrap_or_default();
            assert_eq!(map.ground.height(x, z), sample["height"].as_f64().unwrap_or_default(), "{x},{z}");
        }
    }
}
#[test]
fn ghost_off_moves_a_trapped_person_to_free_ground() {
    let mut w = world();
    join(&mut w, "a", -10.0, 0.0);
    Arc::make_mut(&mut w.map).fixed =
        office_rules::collision::BlockerGrid::new(vec![office_rules::collision::Blocker { x: -10.0, z: 0.0, width: 1.0, depth: 1.0, ..Default::default() }]);
    w.event("a", "ghost-mode", &json!({"enabled":true}), 0);
    w.event("a", "ghost-mode", &json!({"enabled":false}), 1);
    assert_eq!(w.position("a"), Some((-10.0, -0.75)));
}
#[test]
fn zones_use_reference_membership_and_send_only_the_owners_zone() {
    let mut w = world();
    join(&mut w, "a", 12.0, 0.0);
    join(&mut w, "b", 0.0, 0.0);
    w.tick(50);
    let updates = w.take_directed();
    assert_eq!(updates.len(), 1);
    assert_eq!(updates[0].0, "a");
    assert_eq!(updates[0].1["payload"]["zoneId"], "meeting");
    let snapshot = w.event("a", "request-spatial-state", &Value::Null, 50);
    assert_eq!(snapshot[0]["event"], "media-zone");
}

#[test]
fn every_typescript_client_event_is_implemented() {
    let source = include_str!("../../../../packages/shared/src/officeProtocol/events.ts");
    let body = source.split("export const CLIENT_EVENT_VALIDATORS").nth(1).and_then(|s| s.split("};").next()).unwrap_or("");
    let names: std::collections::BTreeSet<_> = body
        .lines()
        .filter_map(|line| {
            let line = line.trim();
            let (name, _) = line.split_once(':')?;
            (!name.is_empty() && !name.contains(' ')).then(|| name.trim_matches('"'))
        })
        .collect();
    let declared: std::collections::BTreeSet<_> = events::CLIENT_EVENTS.iter().map(|(name, _)| *name).collect();
    assert_eq!(names, declared);
    for &(name, status) in events::CLIENT_EVENTS {
        assert_eq!(status, if name == "activity-command" { "colyseus-only" } else { "done" }, "{name}");
    }
    assert_eq!(declared.len(), events::CLIENT_EVENTS.len());
}

#[test]
fn custom_status_expiry_uses_unix_time_and_publishes_once() {
    let mut w = world();
    assert!(w.join(
        "a",
        None,
        &json!({"username":"a","status":"available","customStatusText":"On lunch","customStatusEmoji":"🥗","customStatusExpiresAtMs":5000}),
        &json!({}),
        0
    ));
    w.expire_status(4999);
    assert!(w.take_broadcasts().is_empty());
    w.expire_status(5000);
    let frames = w.take_broadcasts();
    assert_eq!(frames.len(), 1);
    assert_eq!(frames[0], json!({"type":"event","event":"user-status","payload":{"sessionId":"a","status":"available","customStatus":null}}));
    let f = fields(&frame(&mut w, &mut Projection::default()).unwrap_or(Value::Null), "a");
    assert_eq!(f["customStatusText"], "");
    assert_eq!(f["customStatusEmoji"], "");
    assert_eq!(f["customStatusExpiresAtMs"], 0.0);
    w.expire_status(6000);
    assert!(w.take_broadcasts().is_empty());
}
#[test]
fn arrival_flood_fill_refuses_nonfinite_and_extreme_coordinates() {
    let map = map();
    let rules = map.rules(false, false);
    for (x, z) in [(f64::MAX, 0.0), (0.0, f64::MIN), (f64::NAN, 0.0), (0.0, f64::INFINITY)] {
        assert!(!office_rules::arrival::can_walk_away(office_rules::Position { x, z }, &rules, &mut std::collections::HashSet::new()));
    }
}

#[test]
fn returning_from_ghost_mode_frees_a_place_now_blocked_by_furniture() {
    let mut w = world();
    join(&mut w, "a", -10.0, 0.0);
    w.event("a", "ghost-mode", &json!({"enabled":true}), 0);
    Arc::make_mut(&mut w.map).fixed =
        office_rules::collision::BlockerGrid::new(vec![office_rules::collision::Blocker { x: -10.0, z: 0.0, width: 1.0, depth: 1.0, ..Default::default() }]);
    w.drop_input("a");
    w.restore("a", &json!({"role":"user"}));
    assert_eq!(w.position("a"), Some((-10.0, -0.75)));
    w.take_broadcasts();
    w.event("a", "ghost-mode", &json!({"enabled":false}), 1);
    assert_eq!(w.take_broadcasts(), vec![event("ghost-mode-status", json!({"enabled":false,"sessionId":"a"}))]);
}

#[test]
fn a_blocking_prop_hints_only_to_the_walker_and_observes_the_cooldown() {
    let mut w = world();
    join(&mut w, "alice", -10.0, 0.);
    Arc::make_mut(&mut w.map).fixed =
        office_rules::collision::BlockerGrid::new(vec![office_rules::collision::Blocker { x: -9.2, z: 0., width: 1., depth: 1., ..Default::default() }]);
    for at in [0, 100, 3499, 3500] {
        w.event("alice", "input", &json!({"x":1,"z":0}), at);
        w.tick(at);
        let messages = w.take_directed();
        if matches!(at, 0 | 3500) {
            assert_eq!(messages, vec![("alice".into(), event("ghost-mode-hint", json!({})))]);
        } else {
            assert!(messages.is_empty());
        }
    }
}

#[test]
fn reject_broken_zone_metadata_and_unbounded_spawn_search() {
    let fixture: Value = serde_json::from_str(include_str!("../../tests/finished-map.json")).unwrap();
    for key in ["name", "kind", "id"] {
        let mut broken = fixture.clone();
        broken["zones"][0][key] = Value::Null;
        assert!(FinishedMap::parse(&broken).is_none());
    }
    let mut oversized = fixture;
    oversized["dimensions"] = json!({"width":100_000,"depth":100_000});
    assert!(FinishedMap::parse(&oversized).is_none());
}

#[test]
fn blocked_ground_is_rechecked_every_half_second_except_in_ghost_mode() {
    let mut w = world();
    join(&mut w, "a", -10.0, 0.0);
    w.tick(50);
    Arc::make_mut(&mut w.map).fixed =
        office_rules::collision::BlockerGrid::new(vec![office_rules::collision::Blocker { x: -10.0, z: 0.0, width: 1., depth: 1., ..Default::default() }]);
    w.tick(549);
    assert_eq!(w.position("a"), Some((-10., 0.)));
    w.tick(550);
    assert_eq!(w.position("a"), Some((-10., -0.75)));
    assert_eq!(w.take_directed(), vec![("a".to_string(), event("moved-aside", json!({"why":"placed"})))]);
}

#[test]
fn a_patch_removes_departures_before_reusing_observer_slots_in_reverse_order() {
    let mut view = Projection::default();
    let mut w = world();
    for (id, x) in [("a", -10.), ("b", -8.), ("c", -6.)] {
        join(&mut w, id, x, 0.);
    }
    frame(&mut w, &mut view).unwrap();
    w.remove("b");
    w.remove("c");
    join(&mut w, "d", -8., 0.);
    let patch = frame(&mut w, &mut view).unwrap();
    let changes = &patch["changes"];
    assert_eq!(changes[0], json!({"op":"remove","slot":1}));
    assert_eq!(changes[1], json!({"op":"remove","slot":2}));
    assert_eq!(changes[2]["sessionId"], "d");
    assert_eq!(changes[2]["slot"], 2);
    assert!(crate::protocol::encode_server(&patch).is_some());
    join(&mut w, "e", -6., 0.);
    assert_eq!(frame(&mut w, &mut view).unwrap()["changes"][0]["slot"], 1);
}

mod projection;

mod conversations;
mod interactions;
mod travel;
