use super::*;
use crate::world::{FinishedMap, private_access::Action};
use office_rules::Position;
use serde_json::{Value, json};
fn world() -> World {
    let mut data: Value = serde_json::from_str(include_str!("../../../tests/finished-map.json")).expect("map");
    data["vehicles"] =
        json!([{"id":"car","vehicleId":"mount-horse","x":7,"z":0,"rotation":0,"width":0.9,"depth":2.2,"clearanceM":0.25,"collision":true,"drivable":true}]);
    let mut w = World::new(FinishedMap::parse(&data).expect("map"));
    w.talk.office = "office".into();
    w.talk.incarnation = "incarnation".into();
    w
}
fn join(w: &mut World, id: &str, x: f64, z: f64) {
    assert!(w.join(id, None, &json!({"username":id,"role":"user"}), &json!({"lastPosition":{"x":x,"z":z}}), 0));
}
fn lock(w: &mut World) {
    w.tick(50);
    let revision = w.access.zones["studio"].revision;
    assert!(w.access.apply("host", "studio", revision, Action::Lock(None), &w.people, 50).is_ok());
    w.private_reconcile(50);
    w.take_directed();
}
fn fixture() -> World {
    let mut w = world();
    join(&mut w, "host", 12., 0.);
    join(&mut w, "guest", 8., 0.);
    lock(&mut w);
    w
}
fn actions(w: &mut World, id: &str, name: &str) -> Vec<Value> {
    w.take_directed().into_iter().filter(|(who, frame)| who == id && frame["event"] == name).map(|(_, frame)| frame["payload"].clone()).collect()
}
#[test]
fn manual_walk_and_ghost_walk_stop_at_locked_room_and_suppress_hints() {
    for (ghost, driving) in [(false, false), (true, false), (false, true), (true, true)] {
        let mut w = fixture();
        if driving {
            w.event("guest", "vehicle-interact", &json!({"propId":"car"}), 50);
            assert!(w.people["guest"].mount.driving());
        }
        w.event("guest", "ghost-mode", &json!({"enabled":ghost}), 50);
        for now in (100..1500).step_by(50) {
            w.event("guest", "input", &json!({"x":1,"z":0}), now);
            w.tick(now);
        }
        assert!(w.people["guest"].position.x <= 9.);
        assert!(actions(&mut w, "guest", "ghost-mode-hint").is_empty());
        assert!(w.may_hear("host", "studio"));
        assert!(!w.may_hear("guest", "studio"));
    }
}
#[test]
fn revoked_person_keeps_room_locked_and_can_manually_walk_out() {
    let mut w = fixture();
    let rev = w.access.zones["studio"].revision;
    w.access.apply("guest", "studio", rev, Action::Knock("knock".into()), &w.people, 100).expect("knock");
    let rev = w.access.zones["studio"].revision;
    w.access.apply("host", "studio", rev, Action::Admit("knock".into()), &w.people, 200).expect("admit");
    w.people.get_mut("guest").expect("guest").position = Position { x: 10., z: 0. };
    w.tick(250);
    assert!(w.may_hear("guest", "studio"));
    let rev = w.access.zones["studio"].revision;
    w.access.apply("host", "studio", rev, Action::Revoke("guest".into()), &w.people, 300).expect("revoke");
    w.private_reconcile(300);
    assert!(!w.may_hear("guest", "studio"));
    assert!(w.locked("studio"));
    let before = w.people["guest"].position;
    w.tick(500);
    assert_eq!(w.people["guest"].position, before, "access loss alone does not trigger ShutIn");
    for now in (550..1500).step_by(50) {
        w.event("guest", "input", &json!({"x":-1,"z":0}), now);
        w.tick(now);
    }
    assert!(w.people["guest"].position.x < 8.5);
}
#[test]
fn spawn_skips_locked_rooms_and_a_return_retains_admission_until_removal() {
    let mut w = fixture();
    join(&mut w, "outsider", 12., 1.);
    assert!(w.people["outsider"].zone_id.is_none());
    assert!(w.people["outsider"].position.x < 8.75 || w.people["outsider"].position.x > 15.25 || w.people["outsider"].position.z.abs() > 3.25);
    w.drop_input("host");
    w.private_reconcile(100);
    assert!(w.may_hear("host", "studio"), "transport grace preserves voice");
    w.away("host");
    w.private_reconcile(200);
    assert!(!w.may_hear("host", "studio"));
    assert!(w.restore("host", &json!({"role":"user"})));
    w.private_reconcile(250);
    assert!(w.room_may_enter("host", "studio"));
    w.remove("host");
    assert!(!w.access.zones["studio"].admissions.contains_key("host"));
    assert!(!w.access.watches.contains_key("host"));
}
#[test]
fn changed_access_cancels_pending_worker_results_and_refuses_every_journey_destination() {
    let mut w = world();
    join(&mut w, "host", 12., 0.);
    join(&mut w, "guest", 8., 0.);
    w.tick(50);
    w.searches.manual_worker();
    w.event("guest", "auto-move", &json!({"x":12,"z":0,"requestId":"before"}), 50);
    let finish = w.searches.start_job().expect("pending");
    lock(&mut w);
    finish(&mut w.searches);
    w.tick(100);
    assert!(w.people["guest"].travel.is_none());
    for (now, name, payload) in [(600, "auto-move", json!({"x":12,"z":0})), (1200, "auto-move-to-player", json!({"targetSessionId":"host"}))] {
        w.event("guest", name, &payload, now);
        assert!(actions(&mut w, "guest", "auto-move-status").iter().any(|s| s["reason"] == "locked"));
    }
    w.begin_room_journey("guest", "studio", None, 1800);
    assert!(actions(&mut w, "guest", "auto-move-status").iter().any(|s| s["reason"] == "locked"));
}
#[test]
fn an_access_read_never_discloses_moderator_requests_without_current_authorization() {
    let mut w = fixture();
    w.private_event(
        "guest",
        "private-zone-command",
        &json!({"zoneId":"studio","requestId":"knock","expectedRevision":w.access.zones["studio"].revision,"action":"knock"}),
        100,
        true,
    );
    w.take_directed();
    w.private_event("host", "private-zone-access-request", &json!({"zoneId":"studio","requestId":"read"}), 200, false);
    assert!(actions(&mut w, "host", "private-zone-access").is_empty());
    w.private_event("guest", "private-zone-access-request", &json!({"zoneId":"studio","requestId":"read"}), 250, true);
    let snapshots = actions(&mut w, "guest", "private-zone-access");
    assert_eq!(snapshots.len(), 1);
    assert_eq!(snapshots[0]["pendingKnocks"], json!([]));
    assert_eq!(snapshots[0]["revocableGuests"], json!([]));
}
#[test]
fn vehicle_exit_never_lands_in_denied_room_and_no_landing_keeps_the_mount() {
    let mut w = fixture();
    w.people.get_mut("guest").expect("guest").position = Position { x: 8.8, z: 0. };
    w.event("guest", "vehicle-interact", &json!({"propId":"car"}), 100);
    assert!(w.people["guest"].mount.driving());
    assert!(w.exit_vehicle("guest"));
    let at = w.people["guest"].position;
    assert!(!w.people["guest"].access.iter().any(|b| b.overlaps(at, w.map.radius_m)));
    w.event("guest", "vehicle-interact", &json!({"propId":"car"}), 200);
    assert!(w.people["guest"].mount.driving());
    w.people.get_mut("guest").expect("guest").access = Arc::from(vec![Blocker { x: 0., z: 0., width: w.map.width, depth: w.map.depth, ..Blocker::default() }]);
    let at = w.people["guest"].position;
    assert!(!w.exit_vehicle("guest"));
    assert!(w.people["guest"].mount.driving());
    assert_eq!(w.people["guest"].position, at);
}

#[test]
fn seat_journeys_and_following_use_the_same_locked_room_rules() {
    let mut w = world();
    {
        let map = Arc::make_mut(&mut w.map);
        map.zones[0].x = 0.;
        map.zones[0].z = 10.;
        map.recovery_zones[0] = map.zones[0].clone();
        w.access = super::super::private_access::Access::new(map);
    }
    join(&mut w, "host", 1., 10.);
    join(&mut w, "guest", -4., 10.);
    lock(&mut w);
    w.searches.manual_worker();
    w.event("guest", "sit", &json!({"seatId":"seat::seat:0","requestId":"seat"}), 600);
    assert!(actions(&mut w, "guest", "auto-move-status").iter().any(|s| s["reason"] == "locked"));
    w.event("guest", "follow-player", &json!({"targetSessionId":"host"}), 1200);
    w.searches.start_job().expect("follow search")(&mut w.searches);
    w.tick(1250);
    assert!(actions(&mut w, "guest", "follow-status").iter().any(|s| s["status"] == "unreachable"));
    assert!(w.people["guest"].position.x <= -3.);
    w.people.get_mut("guest").expect("guest").position = Position { x: 1., z: 11. };
    assert!(w.free_near("guest"));
    let at = w.people["guest"].position;
    assert!(!w.people["guest"].access.iter().any(|b| b.overlaps(at, w.map.radius_m)));
}
