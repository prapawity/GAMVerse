use super::super::private_access::Action;
use super::*;
use crate::protocol::{decode_server, encode_server};
fn add(w: &mut World, id: &str, x: f64, z: f64) {
    join(w, id, x, z);
    w.bind_voice(id, "0123456789abcdef-id", "office", 1000, 1);
}
fn sync(w: &mut World, id: &str) -> Value {
    let frames = w.social_event(id, "conversation-snapshot-request", &json!({}), 20, true);
    let frame = &frames[0];
    assert!(encode_server(frame).is_some());
    frame["payload"].clone()
}
fn lock(w: &mut World) {
    w.social_event("host", "zone-lock", &json!({"zoneId":"meeting","locked":true}), 100, true);
    assert!(w.locked("meeting"));
    w.refresh_voice(100);
}

#[test]
fn direct_audiences_are_not_the_transitive_group_and_grace_ends_once() {
    let mut w = world();
    add(&mut w, "alice", -25., 0.);
    add(&mut w, "bob", -17., 0.);
    add(&mut w, "carol", -9., 0.);
    let grant = w.voice_grant("alice").unwrap();
    assert_eq!(grant.members.len(), 2);
    assert!(w.voice_grant("carol").is_none());
    w.refresh_voice(1001);
    let after = w.voice_grant("alice").unwrap();
    assert_eq!(after.members.len(), 3);
    assert_eq!(after.room_name, grant.room_name);
    assert_eq!(after.conversation_id, grant.conversation_id);
    assert_eq!(w.spatial_state("alice")[1]["payload"]["sessionIds"], json!(["bob"]));
    assert_eq!(w.spatial_state("bob")[1]["payload"]["sessionIds"], json!(["alice", "carol"]));
    w.drop_input("bob");
    w.refresh_voice(1200);
    assert!(w.voice_grant("bob").is_none());
    assert_eq!(w.audiences()[&grant.room_name].len(), 3);
    w.away("bob");
    w.refresh_voice(9200);
    let jobs = w.voice_jobs();
    assert!(matches!(&jobs[..],[VoiceJob::Remove{room,identities}] if room==&grant.room_name && identities.len()==3));
    assert!(w.audiences().is_empty());
    w.refresh_voice(9250);
    assert!(w.voice_jobs().is_empty());
    assert!(w.restore("bob", &json!({"role":"user"})));
    w.bind_voice("bob", "0123456789abcdef-id", "office", 1000, 9300);
    assert_ne!(w.voice_grant("alice").unwrap().room_name, grant.room_name);
}

#[test]
fn lock_hides_the_conversation_from_discovery_and_approach() {
    let mut w = world();
    add(&mut w, "host", 12., 0.);
    add(&mut w, "outside", 8., 1.);
    let prior = sync(&mut w, "host")["conversation"]["id"].clone();
    assert!(prior.is_string());
    w.take_snapshots();
    lock(&mut w);
    assert_eq!(sync(&mut w, "host")["conversation"]["id"], prior);
    assert!(sync(&mut w, "outside")["conversation"].is_null());
    let frames = w.social_event("outside", "public-conversations-request", &json!({}), 101, true);
    assert_eq!(frames[0]["payload"]["conversations"], json!([]));
    let rejected = w.social_event("outside", "approach-conversation", &json!({"conversationId":prior,"requestId":"no"}), 101, true);
    assert_eq!(rejected.len(), 2);
    assert!(rejected.iter().all(|f| f["payload"]["status"] == "unreachable" && encode_server(f).is_some()));
}

#[test]
fn locking_and_unlocking_leave_full_frames_and_patches_unchanged_inside_nearby_and_far_away() {
    let mut w = world();
    add(&mut w, "host", 12., 1.);
    add(&mut w, "inside", 13., 0.);
    add(&mut w, "outside", 8., 1.);
    add(&mut w, "far", -120., 0.);
    let host = w.people.get_mut("host").unwrap();
    host.sitting = Some("bench::seat:1".into());
    host.media = [true; 3];
    let driver = w.people.get_mut("inside").unwrap();
    driver.mount.prop = Some("car".into());
    driver.mount.vehicle = Some("mount-elk".into());
    let mut views = ["inside", "outside", "far"].map(|id| (id, Projection::default()));
    let mut snapshot = w.capture();
    let before = views.each_mut().map(|(id, view)| view.frame(&mut snapshot, id).unwrap().unwrap());
    lock(&mut w);
    let mut snapshot = w.capture();
    for ((id, view), bytes) in views.iter_mut().zip(&before) {
        assert!(view.frame(&mut snapshot, id).unwrap().is_none(), "{id}");
        assert_eq!(Projection::default().frame(&mut snapshot, id).unwrap().as_ref(), Some(bytes), "{id}");
    }
    let host = w.people.get_mut("host").unwrap();
    host.sitting = None;
    host.position.x = 11.;
    host.media[1] = false;
    let mut snapshot = w.capture();
    for (id, view) in &mut views {
        let patch = decode_server(&view.frame(&mut snapshot, id).unwrap().unwrap()).unwrap();
        let changed = &patch["changes"][0]["fields"];
        assert_eq!(changed["cameraEnabled"], false);
        assert_eq!(changed["sittingPropId"], "");
        assert_eq!(changed.get("x").and_then(Value::as_f64), (*id != "far").then_some(11.));
    }
    w.social_event("host", "zone-lock", &json!({"zoneId":"meeting","locked":false}), 1200, true);
    assert!(!w.locked("meeting"));
    let mut snapshot = w.capture();
    for (id, view) in &mut views {
        assert!(view.frame(&mut snapshot, id).unwrap().is_none(), "{id}");
    }
}

#[test]
fn internal_standing_includes_locked_floor_and_excludes_seats_drivers_ghosts_and_away_people() {
    let mut w = world();
    add(&mut w, "host", 12., 1.);
    for (id, x) in [("seated", 7.), ("driver", 5.), ("ghost", 0.), ("away", -2.), ("parked", -5.)] {
        add(&mut w, id, x, 0.);
    }
    w.people.get_mut("seated").unwrap().sitting = Some("bench::seat:1".into());
    w.people.get_mut("driver").unwrap().mount.vehicle = Some("mount-elk".into());
    w.people.get_mut("parked").unwrap().mount.prop = Some("car".into());
    w.people.get_mut("ghost").unwrap().ghost = true;
    w.away("away");
    lock(&mut w);
    assert_eq!(
        w.standing(),
        json!({
            "names": ["driver", "ghost", "host", "parked", "seated"],
            "people": [{"username":"host","x":12.,"z":1.},{"username":"parked","x":-5.,"z":0.}]
        })
    );
}

fn admitted_guest() -> World {
    let mut w = world();
    add(&mut w, "host", 12., 0.);
    add(&mut w, "guest", 8., 0.);
    lock(&mut w);
    apply(&mut w, "guest", Action::Knock("knock".into()), 200);
    apply(&mut w, "host", Action::Admit("knock".into()), 300);
    w.people.get_mut("guest").unwrap().position.x = 10.;
    w.tick(350);
    w.refresh_voice(350);
    w
}
fn apply(w: &mut World, id: &str, action: Action, now: u64) {
    let rev = w.access.zones["meeting"].revision;
    w.access.apply(id, "meeting", rev, action, &w.people, now).unwrap();
    w.private_reconcile(now);
}

#[test]
fn revocation_removes_only_the_guest_and_leases_never_reach_the_other_member() {
    let mut w = admitted_guest();
    let guest = sync(&mut w, "guest");
    let host = sync(&mut w, "host");
    let lease = guest["admissionLeaseId"].as_str().unwrap();
    assert!(!host.to_string().contains(lease));
    assert_eq!(guest["conversation"], host["conversation"]);
    for (recipients, msg) in w.take_snapshots() {
        assert!(encode_server(&msg).is_some());
        if msg.to_string().contains(lease) {
            assert_eq!(recipients, ["guest"]);
        }
    }
    let old = w.voice_grant("guest").unwrap();
    apply(&mut w, "host", Action::Revoke("guest".into()), 400);
    w.refresh_voice(400);
    assert!(w.voice_grant("guest").is_none());
    assert!(sync(&mut w, "guest")["conversation"].is_null());
    assert_eq!(w.voice_grant("host").unwrap().room_name, old.room_name);
    assert_eq!(w.voice_jobs(), [VoiceJob::Remove { room: old.room_name, identities: vec![old.identity] }]);
    for (who, msg) in w.take_directed() {
        assert!(encode_server(&msg).is_some(), "{who}: {msg}");
    }
}

#[test]
fn a_revoked_guest_still_in_the_room_gets_presence_and_must_consent_to_recording() {
    let mut w = admitted_guest();
    apply(&mut w, "host", Action::Revoke("guest".into()), 400);
    w.refresh_voice(400);
    assert!(w.voice_grant("guest").is_none());
    assert!(sync(&mut w, "guest")["conversation"].is_null());
    w.take_directed();
    let control = |w: &mut World, id, action, now| {
        let payload = json!({"action":action,"zoneId":"meeting","requestId":"recording-request-0001"});
        w.social_event(id, "meeting-recording-control", &payload, now, true);
        w.take_directed()
    };
    let request = control(&mut w, "host", "request", 410);
    assert!(request.iter().any(|(who, f)| who == "host" && f["payload"]["status"] == "awaiting-consent" && f["payload"]["participantCount"] == 2));
    w.refresh_voice(450);
    let status = control(&mut w, "guest", "status", 460);
    assert!(status.iter().any(|(who, f)| who == "guest" && f["event"] == "meeting-recording-consent-request"));
    w.social_event(
        "guest",
        "meeting-recording-control",
        &json!({
            "zoneId":"meeting","requestId":"recording-request-0001","action":"consent","accepted":false
        }),
        470,
        true,
    );
    assert!(w.take_directed().iter().any(|(who, f)| who == "host" && f["payload"]["status"] == "declined"));
    w.people.get_mut("host").unwrap().position.x = 7.;
    w.tick(500);
    w.refresh_voice(500);
    let exits: Vec<_> = w.take_directed().into_iter().filter(|(_, f)| f["event"] == "room-presence").collect();
    assert_eq!(exits, [("guest".into(), event("room-presence", json!({"direction":"exit","zoneId":"meeting","displayName":"host"})))]);
}

#[test]
fn stepping_just_outside_ends_locked_room_voice_and_membership() {
    let mut w = admitted_guest();
    w.people.get_mut("guest").unwrap().position.x = 8.9;
    w.tick(400);
    w.refresh_voice(400);
    assert!(w.locked("meeting"));
    assert!(w.voice_grant("guest").is_none());
    assert!(sync(&mut w, "guest")["conversation"].is_null());
    assert_eq!(sync(&mut w, "host")["conversation"]["members"].as_array().unwrap().len(), 1);
    assert!(w.spatial_state("guest").iter().any(|f| f["event"] == "media-zone" && f["payload"]["zoneId"].is_null()));
}

#[test]
fn retired_epoch_never_grants_while_livekit_stalls_or_after_a_late_completion() {
    let mut w = world();
    add(&mut w, "host", 12., 0.);
    let old = w.voice_grant("host").unwrap();
    w.rotate_voice("meeting");
    w.refresh_voice(100);
    let next = w.voice_grant("host").unwrap();
    assert_ne!(next.room_name, old.room_name);
    assert!(!next.available);
    assert_eq!(next.generation, 1);
    assert_eq!(next.conversation_id, old.conversation_id);
    w.voice_deleted("meeting", "another", true, 110);
    assert!(!w.voice_grant("host").unwrap().available);
    w.voice_deleted("meeting", &old.room_name, false, 200);
    assert_eq!(w.voice_state("meeting"), "unavailable");
    assert!(!w.retry_voice("meeting", 5199));
    assert!(w.retry_voice("meeting", 5200));
    w.voice_deleted("meeting", &old.room_name, true, 5400);
    assert!(w.voice_grant("host").unwrap().available);
    w.voice_deleted("meeting", &old.room_name, false, 5500);
    assert_eq!(w.voice_state("meeting"), "ready");
}

#[test]
fn leaving_a_locked_room_keeps_the_one_second_marker_schedule() {
    let mut w = world();
    add(&mut w, "host", 12., 0.);
    add(&mut w, "outside", -120., 2.);
    lock(&mut w);
    w.tick(100);
    assert_eq!(w.people["host"].marker.x, 12.);
    w.people.get_mut("host").unwrap().position.x = 7.;
    w.tick(150);
    let mut view = Projection::default();
    let full = decode_server(&view.frame(&mut w.capture(), "outside").unwrap().unwrap()).unwrap();
    assert_eq!(fields(&full, "host")["markerX"], 12.);
    w.tick(1099);
    assert!(view.frame(&mut w.capture(), "outside").unwrap().is_none());
    w.tick(1100);
    let patch = decode_server(&view.frame(&mut w.capture(), "outside").unwrap().unwrap()).unwrap();
    assert_eq!(patch["changes"][0]["fields"]["markerX"], 7.);
}

#[test]
fn after_both_paths_and_the_final_check_the_meeting_is_private_and_reachable() {
    let mut w = world();
    add(&mut w, "alice", -10., 0.);
    add(&mut w, "bob", -8., 0.);
    add(&mut w, "other", -15., 2.);
    w.searches.manual_worker();
    w.social_event("alice", "meet-create", &json!({"requestId":"offer","kind":"meet","targetSessionId":"bob"}), 1, true);
    let offer = w.take_directed().into_iter().find(|(id, f)| id == "bob" && f["event"] == "meet-offers").unwrap().1["payload"]["offers"][0].clone();
    w.social_event("bob", "meet-action", &json!({"requestId":"accept","offerId":offer["id"],"action":"accept","expectedRevision":offer["revision"]}), 2, true);
    let mut checks = 0;
    for now in (50..=15000).step_by(50) {
        w.tick(now);
        w.refresh_voice(now);
        if let Some(run) = w.searches.start_job() {
            run(&mut w.searches);
        }
        if w.meet_needs_check() {
            w.meet_checked(true, now);
            checks += 1;
        }
        for (id, f) in w.take_directed() {
            assert!(encode_server(&f).is_some(), "{id} {f}");
            assert_ne!(f["event"], "meet-error", "{f}");
            assert!(id != "other" || f["event"] != "meet-offers");
        }
    }
    assert_eq!(checks, 1);
    assert!(w.locked("meeting"));
    let grant = w.voice_grant("alice").unwrap();
    assert_eq!(grant.kind, "meeting");
    assert_eq!(grant.room_name, w.voice_grant("bob").unwrap().room_name);
    assert_eq!(grant.members.len(), 2);
    assert!(w.voice_grant("other").is_none());
}

#[test]
fn a_replaced_approach_still_receives_its_correlated_result_once() {
    let mut w = world();
    add(&mut w, "alice", -10., 0.);
    add(&mut w, "bob", -8., 0.);
    add(&mut w, "visitor", -24., 0.);
    let conversation = w.voice_grant("alice").unwrap().conversation_id;
    w.searches.manual_worker();
    w.social_event("visitor", "approach-conversation", &json!({"conversationId":conversation,"requestId":"first"}), 25, true);
    let late = w.searches.start_job().unwrap();
    w.event("visitor", "auto-move", &json!({"x":-19.,"z":2.,"requestId":"new"}), 50);
    late(&mut w.searches);
    w.tick(100);
    let replies: Vec<_> = w.take_directed().into_iter().filter(|(id, f)| id == "visitor" && f["event"] == "approach-conversation-result").collect();
    assert_eq!(replies.len(), 1);
    assert_eq!(replies[0].1["payload"]["requestId"], "first");
    assert_eq!(replies[0].1["payload"]["status"], "unreachable");
}
