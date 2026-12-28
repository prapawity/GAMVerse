use super::*;
use crate::world::{
    Projection,
    tests::{join, world},
};
fn setup() -> (World, BTreeMap<String, String>) {
    let mut w = world();
    for user in ["admin", "alice", "bystander"] {
        join(&mut w, user, -12., 0.);
        w.bind_voice(user, user, 1);
    }
    let roles = [("admin", "admin"), ("alice", "user"), ("bystander", "user")].into_iter().map(|(u, r)| (u.into(), r.into())).collect();
    (w, roles)
}
fn command(w: &mut World, user: &str, payload: Value, roles: &BTreeMap<String, String>, now: u64) -> bool {
    let Some(check) = w.spotlight_prepare(user, &payload) else { return false };
    w.spotlight_apply(user, check, roles, now)
}
fn request(w: &mut World, roles: &BTreeMap<String, String>) -> String {
    assert!(command(w, "admin", json!({"action":"request","targetUsername":"alice"}), roles, 1000));
    w.spotlight.requests.values().next().unwrap().id.clone()
}
fn accept(w: &mut World, roles: &BTreeMap<String, String>) {
    let id = request(w, roles);
    assert!(command(w, "alice", json!({"action":"respond","requestId":id,"accept":true}), roles, 1001));
}
#[test]
fn consent_is_private_and_publish_grants_require_current_acceptance() {
    let (mut w, roles) = setup();
    assert!(w.spotlight_grant("alice", true).is_none());
    let id = request(&mut w, &roles);
    let sent = w.take_directed();
    assert_eq!(sent.len(), 2);
    assert!(sent.iter().all(|(id, _)| id != "bystander"));
    assert_eq!(w.spotlight_sync("bystander").unwrap()["payload"], json!({"incoming":[],"outgoing":[]}));
    assert!(!command(&mut w, "bystander", json!({"action":"respond","requestId":id,"accept":true}), &roles, 1001));
    assert!(command(&mut w, "alice", json!({"action":"respond","requestId":id,"accept":true}), &roles, 1001));
    let grant = w.spotlight_grant("alice", true).unwrap();
    assert!(w.audiences()[&format!("office-office-spotlight-{}", grant.2)].contains(&grant.1));
}
#[test]
fn stale_admin_roles_request_changes_expiry_and_epoch_are_refused() {
    let (mut w, mut roles) = setup();
    let id = request(&mut w, &roles);
    let payload = json!({"action":"respond","requestId":id,"accept":true});
    let stale = w.spotlight_prepare("alice", &payload).unwrap();
    roles.insert("admin".into(), "user".into());
    assert!(!w.spotlight_apply("alice", stale.clone(), &roles, 1001));
    roles.insert("admin".into(), "admin".into());
    assert!(!w.spotlight_apply("alice", stale.clone(), &roles, 31_000));
    w.spotlight_tick(31_000);
    assert!(w.spotlight.requests.is_empty());
    assert!(!w.spotlight_apply("alice", stale, &roles, 1001));
    let check = w.spotlight_prepare("admin", &json!({"action":"request","targetUsername":"alice"})).unwrap();
    w.spotlight_depart("bystander", "security");
    assert!(!w.spotlight_apply("admin", check, &roles, 1001));
}
#[test]
fn drop_retains_consent_and_revokes_identity_return_can_listen_then_takeover_rotates() {
    let (mut w, roles) = setup();
    accept(&mut w, &roles);
    let before = w.spotlight_grant("alice", true).unwrap();
    w.voice_jobs();
    w.drop_input("alice");
    assert!(w.talk.epochs.listening.contains_key("alice"));
    assert!(w.spotlight_token_context("alice", true, false).is_some());
    w.away("alice");
    assert!(w.spotlight.image.usernames.contains(&"alice".into()));
    assert_eq!(w.spotlight.image.epoch, before.2);
    assert!(!w.talk.epochs.listening.contains_key("alice"));
    assert!(w.voice_jobs().iter().any(|j| matches!(j,VoiceJob::SpotlightRemove{identities,..} if identities==&vec![before.1.clone()])));
    assert!(w.restore("alice", &json!({"role":"user"})));
    w.bind_voice("alice", "newhash", 10);
    assert!(w.spotlight_grant("alice", true).is_some());
    w.spotlight_depart("alice", "replace");
    assert_ne!(w.spotlight.image.epoch, before.2);
    assert!(w.spotlight_grant("alice", true).is_none());
}
#[test]
fn stop_rotates_every_listener_and_unauthorized_stop_cannot_rotate() {
    let (mut w, roles) = setup();
    accept(&mut w, &roles);
    let first = w.spotlight_grant("alice", true).unwrap();
    w.spotlight_grant("bystander", false);
    assert!(!command(&mut w, "bystander", json!({"action":"stop","targetUsername":"alice"}), &roles, 2000));
    assert_eq!(w.spotlight.image.epoch, first.2);
    w.voice_jobs();
    assert!(command(&mut w, "alice", json!({"action":"stop","targetUsername":"alice"}), &roles, 2000));
    assert_ne!(w.spotlight.image.epoch, first.2);
    assert!(w.voice_jobs().iter().any(|j| matches!(j,VoiceJob::SpotlightRemove{identities,..} if identities.len()==2)));
}
#[test]
fn spotlight_only_patches_reconstruct_typed_state_and_new_fulls() {
    let (mut w, roles) = setup();
    let mut projection = Projection::default();
    let bytes = projection.frame(&mut w.capture(), "alice").unwrap().unwrap();
    let full = crate::protocol::decode_server(&bytes).unwrap();
    assert_eq!(full["spotlight"]["epoch"], w.spotlight.image.epoch);
    assert_eq!(full["spotlight"]["usernames"], json!([]));
    accept(&mut w, &roles);
    let bytes = projection.frame(&mut w.capture(), "alice").unwrap().unwrap();
    let patch = crate::protocol::decode_server(&bytes).unwrap();
    assert_eq!(patch["changes"], json!([]));
    assert_eq!(patch["spotlight"]["usernames"], json!([["alice", true]]));
    assert!(projection.frame(&mut w.capture(), "alice").unwrap().is_none());
}
#[test]
fn typescript_spotlight_transition_corpus() {
    let cases: Value = serde_json::from_str(include_str!("../../../tests/spotlight.json")).unwrap();
    for case in cases.as_array().unwrap() {
        let (mut w, _) = setup();
        let mut latest = "missing-request".to_owned();
        for step in case["steps"].as_array().unwrap() {
            let mut payload = step["payload"].clone();
            if payload["requestId"] == "latest" {
                payload["requestId"] = json!(latest);
            }
            let roles: BTreeMap<String, String> = serde_json::from_value(step["roles"].clone()).unwrap();
            let before = w.spotlight.image.epoch.clone();
            let ok = command(&mut w, step["sender"].as_str().unwrap(), payload, &roles, 1_700_000_000_000);
            assert_eq!(ok, step["ok"].as_bool().unwrap(), "{} {step}", case["name"]);
            assert_eq!(json!(w.spotlight.image.usernames), step["usernames"]);
            assert_eq!(before != w.spotlight.image.epoch, step["rotated"].as_bool().unwrap());
            let requests: Vec<_> = w
                .spotlight
                .requests
                .values()
                .map(|r| json!({"fromUsername":r.from_username,"targetUsername":r.target_username,"expiresAtMs":r.expires_at_ms}))
                .collect();
            assert_eq!(json!(requests), step["requests"]);
            if let Some(r) = w.spotlight.requests.values().next() {
                latest = r.id.clone();
            }
        }
    }
}
#[test]
fn randomized_spotlight_images_reconstruct_after_missed_publications() {
    use rand::{Rng, SeedableRng, rngs::StdRng};
    let (mut w, _) = setup();
    let mut rng = StdRng::seed_from_u64(601);
    let mut observers: Vec<_> = (0..8).map(|_| (Projection::default(), Value::Null)).collect();
    for tick in 0..400 {
        if tick % 3 == 0 {
            Arc::make_mut(&mut w.spotlight.image).epoch = new_key();
        }
        let names = ["admin", "alice", "bystander"].into_iter().filter(|_| rng.random_bool(0.5)).map(String::from).collect();
        Arc::make_mut(&mut w.spotlight.image).usernames = names;
        for (projection, received) in &mut observers {
            if tick > 0 && rng.random_bool(0.3) {
                continue;
            }
            let bytes = projection.frame(&mut w.capture(), "alice").unwrap();
            if let Some(bytes) = bytes {
                let frame = crate::protocol::decode_server(&bytes).unwrap();
                assert_eq!(crate::protocol::encode_server(&frame).unwrap(), bytes);
                if let Some(state) = frame.get("spotlight") {
                    *received = state.clone();
                }
            }
            assert_eq!(
                *received,
                json!({"epoch":w.spotlight.image.epoch,"usernames":w.spotlight.image.usernames.iter().map(|u|json!([u,true])).collect::<Vec<_>>()})
            );
        }
    }
}
#[test]
fn token_final_check_cannot_retrack_a_revoked_identity() {
    let (mut w, roles) = setup();
    accept(&mut w, &roles);
    let grant = w.spotlight_token_context("alice", true, true).unwrap();
    w.away("alice");
    assert!(w.spotlight_token_context("alice", true, false).is_none());
    assert!(!w.talk.epochs.listening.contains_key("alice"));
    assert!(w.restore("alice", &json!({"role":"user"})));
    w.bind_voice("alice", "newhash", 10);
    let next = w.spotlight_token_context("alice", true, true).unwrap();
    assert_eq!(next.2, grant.2);
    assert_ne!(next.1, grant.1);
}
#[test]
fn requests_keep_insertion_order_and_closing_forgets_consent_and_revokes_tracked_tokens() {
    let (mut w, mut roles) = setup();
    roles.insert("charlie".into(), "user".into());
    let first = request(&mut w, &roles);
    assert!(command(&mut w, "admin", json!({"action":"request","targetUsername":"charlie"}), &roles, 1001));
    assert_eq!(w.spotlight_sync("admin").unwrap()["payload"]["outgoing"][0]["id"], first);
    w.spotlight_grant("alice", false);
    let room = w.spotlight_room();
    let jobs = w.close_voice();
    assert!(w.spotlight.requests.is_empty());
    assert!(w.spotlight.image.usernames.is_empty());
    assert!(w.talk.epochs.listening.is_empty());
    assert!(jobs.iter().any(|j| matches!(j,VoiceJob::SpotlightRemove {room:r,identities,..} if r==&room && identities.len()==1)));
}
