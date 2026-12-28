use super::*;
use crate::{
    line,
    room_tests::{account, join, opening, room, room_from_map},
};
use office_server::{protocol::decode_server, world::VoiceJob};
use serde_json::Value;
fn input(id: &str, line_id: Uuid, name: &str, payload: Value) -> Input {
    Input { session: id.into(), line_id, frame: json!({"type":"event","event":name,"payload":payload}) }
}
fn drain(rx: &mut line::Receiver) -> Vec<Value> {
    std::iter::from_fn(|| rx.packets.try_recv().ok()).filter_map(|p| decode_server(&p.bytes)).collect()
}
fn grant(room: &mut Room, authorized: bool, owners: Option<&Owners>, admin: bool) -> GrantResult {
    let (tx, mut rx) = oneshot::channel();
    Social::Grant { hash: "alice".into(), require_admin: admin, reply: tx }.finish(room, authorized, owners);
    rx.try_recv().unwrap()
}

#[test]
fn an_old_line_or_a_new_navigation_cannot_install_a_delayed_invitation() {
    for returned in [false, true] {
        let (mut room, _records) = room();
        let (alice, mut old, ticket, line) = join(&mut room, "alice");
        let (bob, mut other, _, _) = join(&mut room, "bob");
        let mut queue = Queue::default();
        queue.receive(&mut room, input(&alice, line, "meet-create", json!({"requestId":"offer","targetSessionId":bob,"kind":"join-me"})), 1);
        let check = queue.batch();
        if returned {
            let (o, mut current) = opening(ticket, "alice");
            room.enter(o, Some(account("alice", Some("user"))), 2, 2).unwrap();
            check.finish(&mut room, true, None);
            assert!(!drain(&mut current).iter().any(|v| v["event"] == "meet-offers"));
        } else {
            queue.receive(&mut room, input(&alice, line, "input", json!({"x":1,"z":0,"moveSeq":1})), 3);
            check.finish(&mut room, true, None);
            assert!(drain(&mut old).iter().any(|v| v["event"] == "meet-error" && v["payload"]["requestId"] == "offer"));
        }
        assert!(!drain(&mut other).iter().any(|v| v["event"] == "meet-offers"));
    }
}

#[test]
fn active_lines_sync_and_report_activity_while_a_private_read_waits_for_storage() {
    let (mut room, _records) = room();
    let (id, mut rx, ticket, line) = join(&mut room, "alice");
    let (_, mut peer, _, _) = join(&mut room, "bob");
    drain(&mut rx);
    drain(&mut peer);
    let mut q = Queue::default();
    q.receive(&mut room, input(&id, line, "private-zone-access-request", json!({"zoneId":"studio","requestId":"read"})), 10);
    for name in ["conversation-snapshot-request", "public-conversations-request", "meet-sync"] {
        q.receive(&mut room, input(&id, line, name, json!({})), 20);
    }
    q.receive(
        &mut room,
        input(
            &id,
            line,
            "meeting-recording-control",
            json!({
                "zoneId":"studio","requestId":"recording-request-0001","action":"status"
            }),
        ),
        20,
    );
    let media = json!({"microphone":true,"camera":false,"screenShare":true});
    q.receive(&mut room, input(&id, line, "media-activity", media), 20);
    assert_eq!(q.0.len(), 1);
    let replies = drain(&mut rx);
    assert!(replies.iter().any(|v| v["event"] == "conversation-snapshot" && v["payload"]["conversation"]["kind"] == "proximity"));
    assert!(replies.iter().any(|v| v["event"] == "public-conversations" && v["payload"]["conversations"][0]["participantCount"] == 2));
    assert!(replies.iter().any(|v| v["event"] == "meet-offers" && v["payload"]["offers"] == json!([])));
    assert!(replies.iter().any(|v| v["event"] == "meeting-recording-state" && v["payload"]["status"] == "none"));
    room.tick(50);
    assert!(drain(&mut peer).iter().any(|v| v["type"] == "patch" && v["changes"][0]["fields"]["microphoneEnabled"] == true));
    let (o, mut returned) = opening(ticket, "alice");
    room.enter(o, Some(account("alice", Some("user"))), 60, 60).unwrap();
    drain(&mut returned);
    q.receive(&mut room, input(&id, line, "conversation-snapshot-request", json!({})), 70);
    assert!(drain(&mut returned).is_empty());
}

#[test]
fn waiting_for_storage_has_a_deadline_and_never_returns_protected_data() {
    let (mut room, _records) = room();
    let (id, mut rx, _, line) = join(&mut room, "alice");
    drain(&mut rx);
    let mut q = Queue::default();
    q.receive(&mut room, input(&id, line, "private-zone-access-request", json!({"zoneId":"studio","requestId":"read"})), 0);
    q.receive(&mut room, input(&id, line, "meet-create", json!({"kind":"meet","requestId":"offer","targetSessionId":"bob"})), 0);
    q.expire(&mut room, 5_000);
    assert!(q.is_empty());
    let frames = drain(&mut rx);
    assert!(frames.iter().any(|v| v["event"] == "private-zone-result" && v["payload"] == json!({"requestId":"read","error":SERVICE_ERROR,"ok":false})));
    assert!(frames.iter().any(|v| v["event"] == "meet-error" && v["payload"]["requestId"] == "offer"));
    assert!(!frames.iter().any(|v| v["event"] == "private-zone-access" || v["event"] == "meet-offers"));
    assert!(grant(&mut room, false, None, false).is_err());
    assert!(grant(&mut room, true, None, false).unwrap().is_none());
}

#[test]
fn the_latest_role_and_session_control_moderation_while_the_participant_stays_in_voice() {
    let (mut room, _records) = room();
    let (_, rx, _, _) = join(&mut room, "alice");
    let (_, other, _, _) = join(&mut room, "bob");
    for (at, role) in [(5, "admin"), (7, "user")] {
        room.recheck(Some("alice"), &[("alice".into(), account("alice", Some(role)))].into(), at);
        assert_eq!(grant(&mut room, true, None, true).unwrap().is_some(), role == "admin");
        assert!(grant(&mut room, true, None, false).unwrap().is_some());
    }
    drop(rx);
    assert!(grant(&mut room, true, None, false).unwrap().is_none());
    room.kick("alice");
    assert!(grant(&mut room, true, None, false).unwrap().is_none());
    assert_eq!(*other.close.borrow(), None);
}
#[test]
fn transferring_a_desk_retires_old_voice_and_its_admissions_but_keeps_the_office() {
    let mut map: Value = serde_json::from_str(include_str!("../../../tests/finished-map.json")).unwrap();
    map["zones"][0]["x"] = json!(-10);
    map["zones"][0]["kind"] = json!("private");
    map["zones"][0]["ownerUsername"] = json!("alice");
    let (mut room, _records) = room_from_map(map);
    let (id, rx, _, _) = join(&mut room, "alice");
    room.world.social_event(&id, "zone-lock", &json!({"zoneId":"studio","locked":true}), 1, true);
    assert!(room.world.locked("studio"));
    let owners = |user: &str| Owners::from([("studio".into(), user.into())]);
    let old = grant(&mut room, true, Some(&owners("alice")), false).unwrap().unwrap();
    assert!(grant(&mut room, true, Some(&owners("bob")), false).unwrap().is_none());
    assert_eq!(room.world.private_owner("studio"), Some("bob"));
    assert!(!room.world.room_may_enter(&id, "studio"));
    assert_eq!(*rx.close.borrow(), None);
    assert!(room.world.voice_jobs().iter().any(|job| matches!(job, VoiceJob::Delete{room,..} if room==&old.room_name)));
}

#[test]
fn an_unverified_return_is_refused_while_any_room_is_locked() {
    let mut map: Value = serde_json::from_str(include_str!("../../../tests/finished-map.json")).unwrap();
    map["zones"][0]["x"] = json!(-10);
    let (mut room, _records) = room_from_map(map);
    let (id, rx, ticket, _) = join(&mut room, "alice");
    let (_, other, _, _) = join(&mut room, "bob");
    room.world.social_event(&id, "zone-lock", &json!({"zoneId":"studio","locked":true}), 1, true);
    assert!(room.world.locked("studio"));
    drop(rx);
    room.tick(50);
    let (o, mut pending) = opening(ticket.clone(), "alice");
    assert!(room.return_unchecked(o, 3050).is_err());
    assert!(drain(&mut pending).is_empty());
    let (o, mut verified) = opening(ticket, "alice");
    assert_eq!(room.enter(o, Some(account("alice", Some("user"))), 3100, 3150).unwrap(), id);
    assert!(!drain(&mut verified).is_empty());
    assert_eq!(*other.close.borrow(), None);
}
