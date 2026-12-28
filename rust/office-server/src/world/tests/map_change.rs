use super::*;
use crate::world::PreparedMap;
use office_rules::collision::{Blocker, BlockerGrid};

fn furnished() -> World {
    let mut data: Value = serde_json::from_str(include_str!("../../../tests/finished-map.json")).unwrap();
    data["vehicles"] = json!([{"id":"horse","vehicleId":"mount-horse","x":0,"z":-10,"rotation":0,
        "width":0.9,"depth":2.2,"clearanceM":0.25,"collision":true,"drivable":true}]);
    data["zones"][0]["kind"] = "private".into();
    data["zones"][0]["ownerUsername"] = "host".into();
    World::for_office(FinishedMap::parse(&data).unwrap(), "office".into(), 0)
}

fn blocked_pair() -> (World, FinishedMap) {
    let mut w = world();
    join(&mut w, "a", -10., 0.);
    join(&mut w, "b", -20., 0.);
    let mut next = (*w.map).clone();
    next.fixed = BlockerGrid::new(vec![Blocker { x: -10., z: 0., width: 2., depth: 2., ..Blocker::default() }]);
    (w, next)
}

#[test]
fn planned_moves_require_the_same_source_but_unblocked_people_can_keep_walking() {
    let (mut w, next) = blocked_pair();
    let prepared = PreparedMap::new(next).plan(w.map_occupants());
    assert!(w.map_plan_current(&prepared));
    w.people.get_mut("b").unwrap().position.z += 1.;
    assert!(w.map_plan_current(&prepared));
    w.people.get_mut("a").unwrap().position.x += 0.2;
    assert!(!w.map_plan_current(&prepared));
    w.people.get_mut("a").unwrap().position.x -= 0.2;
    assert!(w.map_plan_current(&prepared));
    w.drop_input("a");
    assert!(!w.map_plan_current(&prepared));
}

#[test]
fn planned_places_are_rechecked_after_a_person_walks_into_them() {
    let (mut preview, next) = blocked_pair();
    let prepared = PreparedMap::new(next).plan(preview.map_occupants());
    preview.apply_map(prepared, true, true, false, 50).unwrap();
    let at = preview.people["a"].position;
    let (mut w, next) = blocked_pair();
    let prepared = PreparedMap::new(next).plan(w.map_occupants());
    w.people.get_mut("b").unwrap().position = at;
    assert!(!w.map_plan_current(&prepared));
}

#[test]
fn lock_changes_fences_roles_and_roster_changes_invalidate_planned_moves() {
    for change in ["lock", "fence", "role", "roster"] {
        let (mut w, next) = blocked_pair();
        let prepared = PreparedMap::new(next).plan(w.map_occupants());
        match change {
            "lock" => w.access.zones.get_mut("meeting").unwrap().locked = true,
            "fence" => {
                w.access.fenced.insert("meeting".into());
            }
            "role" => w.set_role("a", "maintainer"),
            "roster" => w.remove("b"),
            _ => unreachable!(),
        }
        assert!(!w.map_plan_current(&prepared), "{change}");
    }
}

#[test]
fn a_plan_without_blocked_people_allows_motion_until_the_new_geometry_blocks_it() {
    let mut w = world();
    join(&mut w, "a", -10., 0.);
    let prepared = PreparedMap::new((*w.map).clone()).plan(w.map_occupants());
    w.people.get_mut("a").unwrap().position.x = -15.;
    assert!(w.map_plan_current(&prepared));
    w.people.get_mut("a").unwrap().position.x = 3.;
    assert!(!w.map_plan_current(&prepared));
}

#[test]
fn an_unplanned_or_stale_geometry_map_keeps_every_part_of_the_present_world() {
    let (mut w, next) = blocked_pair();
    let old = w.map.clone();
    assert!(w.apply_map(PreparedMap::new(next.clone()), true, true, false, 50).is_none());
    assert!(Arc::ptr_eq(&old, &w.map));
    assert_eq!(w.people["a"].world_version, 4);
    let prepared = PreparedMap::new(next).plan(w.map_occupants());
    w.people.get_mut("a").unwrap().position.x += 0.1;
    assert!(w.apply_map(prepared, true, true, false, 100).is_none());
    assert!(Arc::ptr_eq(&old, &w.map));
    assert_eq!(w.people["a"].world_version, 4);
    assert_eq!(w.take_retired_maps().len(), 2);
}

#[test]
fn a_distant_wall_edit_commits_while_the_driver_keeps_moving_between_plan_and_apply() {
    let mut w = furnished();
    join(&mut w, "a", -2., -10.);
    w.event("a", "vehicle-interact", &json!({"propId":"horse"}), 0);
    w.event("a", "input", &json!({"x":-1,"z":0}), 0);
    w.tick(50);
    let mut next = (*w.map).clone();
    next.fixed = BlockerGrid::new(vec![Blocker { x: 15., z: 12., width: 0.5, depth: 6., ..Default::default() }]);
    let plan = PreparedMap::new(next).plan(w.map_occupants());
    let original = w.people["a"].position;
    for time in [100, 150, 200, 250] {
        w.tick(time);
    }
    let live = w.people["a"].position;
    assert!(live.x < original.x);
    assert!(w.apply_map(plan, true, true, false, 251).unwrap().is_empty());
    assert_eq!(w.people["a"].position, live);
    assert!(!w.vehicles.rules(&w.map, None, false, false).is_walkable(live));
    assert!(w.vehicles.rules(&w.map, None, false, false).is_walkable(original));
    w.tick(300);
    assert!(w.people["a"].position.x < live.x);
}

#[test]
fn map_reconciliation_uses_pedestrian_radius_for_a_driver_as_the_reference_does() {
    let mut w = furnished();
    join(&mut w, "a", -2., -10.);
    w.event("a", "vehicle-interact", &json!({"propId":"horse"}), 0);
    w.tick(50);
    let at = w.people["a"].position;
    w.take_directed();
    let mut next = (*w.map).clone();
    next.fixed = BlockerGrid::new([-0.55, 0.55].map(|dx| Blocker { x: at.x + dx, z: at.z, width: 0.2, depth: 10., ..Blocker::default() }).to_vec());
    let prepared = PreparedMap::new(next).plan(w.map_occupants());
    assert!(w.map_plan_current(&prepared));
    assert!(w.apply_map(prepared, true, true, false, 70).unwrap().is_empty());
    assert_eq!(w.people["a"].position, at);
    assert!(!w.vehicles.rules(&w.map, w.people["a"].mount.driver(), false, false).is_walkable(at), "journeys apply the wider driver clearance separately");
    assert!(!w.take_directed().iter().any(|(_, f)| f["event"] == "moved-aside"));
}

#[test]
#[ignore = "release timing for a replacement map with 140 people and no place to stand"]
fn unplaceable_map_room_ticks() {
    use std::time::Instant;
    let mut w = world();
    for i in 0..140 {
        join(&mut w, &i.to_string(), -20. + (i % 14) as f64 * 1.2, -20. + (i / 14) as f64 * 1.2);
    }
    let mut next = (*w.map).clone();
    next.width = 4.;
    next.depth = 4.;
    next.fixed = BlockerGrid::new(vec![Blocker { x: 0., z: 0., width: 8., depth: 8., ..Blocker::default() }]);
    let before = Instant::now();
    let prepared = PreparedMap::new(next).plan(w.map_occupants());
    let planning = before.elapsed();
    assert!(w.map_plan_current(&prepared));
    let before = Instant::now();
    let close = w.apply_map(prepared, true, true, false, 50).unwrap();
    let elapsed = before.elapsed();
    assert_eq!(close.len(), 140);
    assert!(elapsed.as_millis() < super::TICK_INTERVAL_MS as u128);
    println!("140 unplaceable people, blocking plan {:.3} ms, actor apply {:.3} ms", planning.as_secs_f64() * 1000., elapsed.as_secs_f64() * 1000.);
}

#[test]
fn a_live_map_moves_a_blocked_person_and_publishes_the_new_world_version() {
    let mut w = world();
    join(&mut w, "a", -10., 0.);
    let mut view = Projection::default();
    frame(&mut w, &mut view).unwrap();
    let mut next = (*w.map).clone();
    next.fixed = BlockerGrid::new(vec![Blocker { x: -10., z: 0., width: 2., depth: 2., ..Blocker::default() }]);
    assert!(w.apply_map(PreparedMap::new(next).plan(w.map_occupants()), true, true, false, 50).unwrap().is_empty());
    let at = w.people["a"].position;
    assert!(w.map.rules(false, false).is_walkable(at));
    assert!(office_rules::js_math::hypot(at.x + 10., at.z) < 6.);
    let delta = frame(&mut w, &mut view).unwrap();
    assert_eq!(delta["changes"][0]["fields"]["worldVersion"], 5);
    assert!(w.take_directed().iter().any(|(_, f)| f["event"] == "moved-aside"));
}

#[test]
fn decorative_saves_keep_pending_searches_and_geometry_but_advance_images() {
    let mut w = world();
    join(&mut w, "a", -10., 0.);
    w.searches.manual_worker();
    w.event("a", "auto-move", &json!({"x":-5,"z":0}), 0);
    let finish = w.searches.start_job().unwrap();
    let old = w.map.clone();
    assert!(w.apply_map(PreparedMap::new((*old).clone()).plan(w.map_occupants()), false, true, false, 20).unwrap().is_empty());
    assert!(Arc::ptr_eq(&old, &w.map));
    finish(&mut w.searches);
    w.tick(50);
    assert!(w.people["a"].travel.is_some());
    assert!(w.people["a"].position.x > -10.);
    assert_eq!(w.people["a"].world_version, 5);
}

#[test]
fn changed_map_drops_completed_old_search_results_and_retries_the_new_grid() {
    let mut w = world();
    join(&mut w, "a", -10., 0.);
    w.searches.manual_worker();
    w.event("a", "auto-move", &json!({"x":-5,"z":0}), 0);
    let finish = w.searches.start_job().unwrap();
    finish(&mut w.searches);
    let mut next = (*w.map).clone();
    next.fixed = BlockerGrid::new(vec![Blocker { x: -7., z: 0., width: 1., depth: 6., ..Blocker::default() }]);
    let old = w.map.clone();
    w.apply_map(PreparedMap::new(next).plan(w.map_occupants()), true, true, false, 20).unwrap();
    assert!(!Arc::ptr_eq(&old, &w.map));
    w.tick(50);
    assert_eq!(w.people["a"].position.x, -10., "mailbox result for the old map never moves anyone");
    w.tick(500);
    let finish = w.searches.start_job().unwrap();
    finish(&mut w.searches);
    w.tick(550);
    assert!(w.people["a"].position != Position { x: -10., z: 0. });
    assert!(w.map.rules(false, false).is_walkable(w.people["a"].position));
}

#[test]
fn map_without_a_place_marks_the_person_away_and_returns_the_session_to_close() {
    let mut w = world();
    join(&mut w, "a", 0., 0.);
    let mut next = (*w.map).clone();
    next.width = 4.;
    next.depth = 4.;
    next.fixed = BlockerGrid::new(vec![Blocker { x: 0., z: 0., width: 8., depth: 8., ..Blocker::default() }]);
    assert_eq!(w.apply_map(PreparedMap::new(next).plan(w.map_occupants()), true, true, false, 20).unwrap(), ["a"]);
    assert_eq!(w.people["a"].presence, "away");
}

#[test]
fn new_people_and_markers_receive_the_live_wrapping_world_version() {
    let mut w = world();
    join(&mut w, "a", -150., 0.);
    join(&mut w, "b", 150., 0.);
    w.world_version = u8::MAX;
    let mut view = Projection::default();
    frame(&mut w, &mut view).unwrap();
    w.apply_map(PreparedMap::new((*w.map).clone()).plan(w.map_occupants()), false, true, false, 20).unwrap();
    join(&mut w, "c", 10., 0.);
    let update = frame(&mut w, &mut view).unwrap();
    assert_eq!(w.people["c"].world_version, 0);
    for change in update["changes"].as_array().unwrap() {
        assert_eq!(change["fields"]["worldVersion"], 0);
    }
}

#[test]
fn live_and_parked_vehicle_poses_survive_reordering_and_missing_mounts_exit() {
    for parked in [false, true] {
        let mut w = furnished();
        join(&mut w, "a", -2., -10.);
        w.event("a", "vehicle-interact", &json!({"propId":"horse"}), 0);
        w.event("a", "input", &json!({"x":-1,"z":0}), 0);
        w.tick(50);
        if parked {
            assert!(w.exit_vehicle("a"));
        }
        let pose = w.people["a"].vehicle;
        let before = w.people["a"].position;
        w.take_directed();
        let mut next = (*w.map).clone();
        let mut other = next.vehicles[0].clone();
        other.id = "other".into();
        other.position = Position { x: 20., z: 20. };
        next.vehicles.insert(0, other);
        w.apply_map(PreparedMap::new(next).plan(w.map_occupants()), true, true, false, 70).unwrap();
        assert_eq!(w.people["a"].mount.index, 1);
        assert_eq!(w.people["a"].vehicle.x, pose.x);
        assert_eq!(w.people["a"].position, before);
        let rules = w.vehicles.rules(&w.map, None, false, false);
        assert!(!rules.is_walkable(Position { x: pose.x as f64, z: pose.z as f64 }));
        assert!(rules.is_walkable(Position { x: 0., z: -10. }), "the saved pose is excluded when its live rider survives");
        assert!(!w.take_directed().iter().any(|(_, f)| f["event"] == "vehicle-exited"));
        let mut removed = (*w.map).clone();
        removed.vehicles.remove(1);
        w.apply_map(PreparedMap::new(removed).plan(w.map_occupants()), true, true, false, 80).unwrap();
        assert!(w.people["a"].mount.prop.is_none());
        assert!(w.people["a"].mount.vehicle.is_none());
        assert_eq!(w.take_directed().iter().filter(|(_, f)| f["event"] == "vehicle-exited").count(), usize::from(!parked));
    }
}

#[test]
fn removed_seats_clear_sitting_and_withdraw_offers_on_the_next_tick() {
    let mut w = furnished();
    join(&mut w, "a", -0.7, 10.);
    w.tick(50);
    assert_eq!(w.people["a"].offered, Some(0));
    w.people.get_mut("a").unwrap().sitting = Some("seat::seat:0".into());
    w.take_directed();
    let mut next = (*w.map).clone();
    next.seats.clear();
    w.apply_map(PreparedMap::new(next).plan(w.map_occupants()), true, true, true, 70).unwrap();
    assert!(w.people["a"].sitting.is_none());
    assert!(!w.take_directed().iter().any(|(_, f)| f["event"] == "seat-offer"));
    w.tick(100);
    assert!(w.take_directed().iter().any(|(id, f)| id == "a" && f["event"] == "seat-offer" && f["payload"].is_null()));
}

#[test]
fn lock_admissions_survive_unrelated_maps_and_owner_change_revokes_audio_without_moving_people() {
    use crate::world::private_access::Action;
    let mut w = furnished();
    join(&mut w, "host", 12., 0.);
    join(&mut w, "guest", 8., 0.);
    w.bind_voice("host", "hosthash", 0);
    w.bind_voice("guest", "guesthash", 0);
    let revision = w.access.zones["studio"].revision;
    w.access.apply("host", "studio", revision, Action::Lock(None), &w.people, 10).unwrap();
    let revision = w.access.zones["studio"].revision;
    w.access.apply("guest", "studio", revision, Action::Knock("knock".into()), &w.people, 20).unwrap();
    let revision = w.access.zones["studio"].revision;
    w.access.apply("host", "studio", revision, Action::Admit("knock".into()), &w.people, 30).unwrap();
    w.people.get_mut("guest").unwrap().position.x = 10.;
    w.tick(50);
    w.refresh_voice(50);
    assert!(w.may_hear("guest", "studio"));
    let mut next = (*w.map).clone();
    next.zones[0].x += 0.2;
    next.zones[0].width += 0.2;
    w.apply_map(PreparedMap::new(next).plan(w.map_occupants()), true, true, false, 70).unwrap();
    assert!(w.locked("studio"));
    assert!(w.may_hear("guest", "studio"));
    assert!(w.access.zones["studio"].admissions.contains_key("guest"));
    let at = w.people["guest"].position;
    let mut next = (*w.map).clone();
    next.zone_owners.insert("studio".into(), Some("somebody-else".into()));
    w.apply_map(PreparedMap::new(next).plan(w.map_occupants()), true, false, false, 80).unwrap();
    w.refresh_voice(80);
    assert_eq!(w.people["guest"].position, at);
    assert!(w.locked("studio"));
    assert!(!w.may_hear("guest", "studio"));
    assert!(!w.room_may_enter("guest", "studio"));
    assert!(w.voice_grant("guest").is_none());
    let snapshot = w.access.snapshot("host", "studio", &w.people, 80, "rotating").unwrap();
    let frame = json!(snapshot);
    assert_eq!(frame["pendingKnocks"], json!([]));
    assert_eq!(frame["revocableGuests"], json!([]));
    assert!(w.voice_jobs().iter().any(|job| matches!(job, crate::world::VoiceJob::Delete { zone, .. } if zone == "studio")));
}

#[test]
fn deleting_a_room_retires_only_used_media_and_forgets_the_deleted_epoch() {
    for occupied in [false, true] {
        let mut w = world();
        if occupied {
            join(&mut w, "a", 12., 0.);
            w.bind_voice("a", "hash", 1);
            w.refresh_voice(1);
            assert!(w.voice_grant("a").is_some());
        }
        let mut next = (*w.map).clone();
        next.zones.clear();
        next.zone_owners.clear();
        next.zone_metadata.clear();
        assert!(w.apply_map(PreparedMap::new(next).plan(w.map_occupants()), true, true, false, 50).unwrap().is_empty());
        w.refresh_voice(50);
        assert!(w.voice_grant("a").is_none());
        let mut deletes = 0;
        for job in w.voice_jobs() {
            if let VoiceJob::Delete { zone, room } = job {
                assert_eq!(zone, "meeting");
                w.voice_deleted(&zone, &room, true, 60);
                deletes += 1;
            }
        }
        assert_eq!(deletes, usize::from(occupied));
        assert!(!w.close_voice().iter().any(|job| matches!(job, VoiceJob::Delete { .. })));
    }
}
