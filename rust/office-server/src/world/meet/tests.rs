use super::*;
use crate::world::tests::{join, world};
fn frames(w: &mut World) -> Vec<Value> {
    w.take_directed().into_iter().map(|(_, frame)| frame).filter(|frame| frame["event"].as_str().is_some_and(|event| event.starts_with("meet"))).collect()
}
#[test]
fn strangers_cannot_see_or_answer_an_offer_and_replayed_requests_are_stable() {
    let mut w = world();
    for (id, x) in [("a", -10.), ("b", -8.), ("c", -6.)] {
        join(&mut w, id, x, 0.);
    }
    w.meet_event("a", "meet-create", &json!({"requestId":"offer","kind":"join-me","targetSessionId":"b"}), 1, true);
    let snapshots = frames(&mut w);
    assert!(snapshots.iter().any(|frame| frame["payload"]["offers"].as_array().is_some_and(|a| a.len() == 1)));
    let offer = w.meets.requests.visible("a")[0].clone();
    assert!(w.meets.requests.visible("c").is_empty());
    w.meet_event("c", "meet-action", &json!({"requestId":"steal","offerId":offer.id,"action":"accept","expectedRevision":1}), 2, true);
    assert_eq!(frames(&mut w)[0]["payload"]["error"], problem("not-yours", ""));
    w.meet_event("a", "meet-create", &json!({"requestId":"offer","kind":"join-me","targetSessionId":"b"}), 3, true);
    assert_eq!(w.meets.requests.visible("a").len(), 1);
    assert_eq!(w.meets.requests.visible("a")[0].id, offer.id);
    frames(&mut w);
    w.meet_event("c", "meet-sync", &json!({}), 4, true);
    assert!(frames(&mut w)[0]["payload"]["offers"].as_array().unwrap().is_empty());
}
#[test]
fn expired_cancelled_and_departed_offers_cannot_be_accepted() {
    for ending in ["expire", "remove", "away", "takeover"] {
        let mut w = world();
        join(&mut w, "a", -10., 0.);
        join(&mut w, "b", -8., 0.);
        w.meet_event("a", "meet-create", &json!({"requestId":"offer","kind":"join-me","targetSessionId":"b"}), 1, true);
        let offer = w.meets.requests.visible("a")[0].clone();
        frames(&mut w);
        match ending {
            "expire" => w.meet_tick(30_001),
            "remove" => w.remove("a"),
            "away" => w.away("a"),
            _ => {
                assert!(w.join("next", Some("a"), &json!({"username":"a","role":"user"}), &json!({}), 2));
            }
        }
        frames(&mut w);
        w.meet_event("b", "meet-action", &json!({"requestId":"accept","offerId":offer.id,"action":"accept","expectedRevision":1}), 30_002, true);
        assert_eq!(frames(&mut w).last().unwrap()["payload"]["error"], problem("gone", ""), "{ending}");
        assert!(w.people["b"].travel.is_none());
    }
}
#[test]
fn membership_denial_is_correlated_and_leaves_no_pending_offer() {
    let mut w = world();
    join(&mut w, "a", -10., 0.);
    join(&mut w, "b", -8., 0.);
    w.meet_event("a", "meet-create", &json!({"requestId":"offer","kind":"join-me","targetSessionId":"b"}), 1, false);
    assert_eq!(frames(&mut w)[0]["payload"], json!({"requestId":"offer","error":problem("no-membership","")}));
    assert!(w.meets.requests.visible("a").is_empty());
}
#[test]
fn private_recording_status_never_reveals_other_participants_or_requester() {
    let mut w = world();
    join(&mut w, "a", 12., 0.);
    join(&mut w, "b", 12., 1.);
    join(&mut w, "c", -10., 0.);
    w.tick(50);
    frames(&mut w);
    let req = "recording-request-0001";
    w.meet_event("a", "meeting-recording-control", &json!({"action":"request","zoneId":"meeting","requestId":req}), 51, true);
    assert!(frames(&mut w).iter().any(|frame| frame["event"] == "meeting-recording-consent-request"));
    w.meet_event("c", "meeting-recording-control", &json!({"action":"status","zoneId":"meeting","requestId":req}), 52, true);
    assert_eq!(frames(&mut w), vec![super::super::event("meeting-recording-state", json!({"zoneId":"meeting","requestId":req,"status":"none"}))]);
}
#[test]
fn typed_meet_and_recording_state_matches_typescript_corpus() {
    let corpus: Value = serde_json::from_str(include_str!("../../../tests/meetings.json")).unwrap();
    let cases = corpus["recording"].as_array().unwrap();
    for case in cases {
        let mut recording = Recording::default();
        let mut output = vec![];
        for cmd in case["commands"].as_array().unwrap() {
            let id = cmd["id"].as_str().unwrap_or("a");
            let zone = "meeting";
            let req = "recording-request-0001";
            let notices = match cmd["action"].as_str().unwrap() {
                "request" => recording
                    .request(
                        id,
                        zone,
                        req,
                        cmd["members"]
                            .as_array()
                            .unwrap()
                            .iter()
                            .map(|m| {
                                let id = m.as_str().unwrap();
                                (id.into(), id.into())
                            })
                            .collect(),
                        cmd["now"].as_u64().unwrap(),
                    )
                    .unwrap_or_default(),
                "consent" => recording.consent(id, zone, req, cmd["accepted"] == true).unwrap_or_default(),
                "started" => recording.started(id, zone, req).unwrap_or_default(),
                "stop" => recording.stop(id, zone, req).unwrap_or_default(),
                "status" => recording.report(id, zone, req),
                "left" => recording.left(id, zone),
                "arrived" => recording.arrived(id, zone, id),
                "disconnect" => recording.disconnect(id),
                "expire" => recording.expire(cmd["now"].as_u64().unwrap()),
                _ => panic!("invalid corpus"),
            };
            output.extend(notices.into_iter().map(|(id, notice)| json!({"id":id,"event":notice.frame()})));
        }
        assert_eq!(json!(output), case["output"], "{}", case["name"]);
    }
}
#[test]
fn room_floor_and_seat_fallback_match_typescript_route_answers() {
    use office_rules::routes::{RoomSeat, RouteMap};
    let corpus: Value = serde_json::from_str(include_str!("../../../tests/meetings.json")).unwrap();
    let corpus = &corpus["roomRoutes"];
    let map = super::super::FinishedMap::parse(&corpus["finished"]).unwrap();
    let rules = map.rules(false, false);
    let grid = RouteMap::build(&rules, &map.zones, &map.restrooms, &|| false)
        .unwrap()
        .with_room_seats(map.seats.iter().enumerate().map(|(index, s)| RoomSeat { index, prop: s.prop, approaches: s.approaches(), bed: s.bed }).collect());
    let pos = |v: &Value| Position { x: v["x"].as_f64().unwrap(), z: v["z"].as_f64().unwrap() };
    for case in corpus["cases"].as_array().unwrap() {
        let taken: Vec<_> = case["taken"].as_array().unwrap().iter().map(pos).collect();
        let occupied: Vec<_> = case["occupiedSeatIds"]
            .as_array()
            .unwrap()
            .iter()
            .filter_map(|value| map.seats.iter().position(|s| Some(s.id.as_ref()) == value.as_str()))
            .collect();
        let got =
            grid.search_with_seats(&rules, &map.ghost, pos(&case["start"]), Goal::Room(0), &taken, &occupied, map.full_volume_m, map.farthest_talk_m, &|| {
                false
            });
        let expected = &case["result"];
        if expected["points"].is_null() {
            assert_eq!(got.as_ref().err().map(|p| p.as_str()), expected["reason"].as_str());
            continue;
        }
        let got = got.unwrap();
        let target = pos(&expected["destination"]);
        assert!((got.destination.x - target.x).abs() < 1e-9 && (got.destination.z - target.z).abs() < 1e-9, "{}", case["name"]);
        assert_eq!(got.points.len(), expected["points"].as_array().unwrap().len());
        for (point, expected) in got.points.iter().zip(expected["points"].as_array().unwrap()) {
            let expected = pos(expected);
            assert!((point.x - expected.x).abs() < 1e-9 && (point.z - expected.z).abs() < 1e-9, "{}", case["name"]);
        }
        assert_eq!(got.seat.and_then(|i| map.seats.get(i)).map(|s| s.id.as_ref()), expected["propId"].as_str());
    }
}
#[test]
fn prompt_reconnection_preserves_pending_offer() {
    let mut w = world();
    join(&mut w, "a", -10., 0.);
    join(&mut w, "b", -8., 0.);
    w.meet_event("a", "meet-create", &json!({"requestId":"offer","kind":"join-me","targetSessionId":"b"}), 1, true);
    let offer = w.meets.requests.visible("a")[0].clone();
    w.drop_input("a");
    w.meet_tick(50);
    assert_eq!(w.meets.requests.get(&offer.id).unwrap().state, "pending");
    assert!(w.restore("a", &json!({"role":"user"})));
    w.meet_event("b", "meet-action", &json!({"requestId":"decline","offerId":offer.id,"action":"decline","expectedRevision":1}), 100, true);
    assert_eq!(w.meets.requests.get(&offer.id).unwrap().state, "declined");
}

#[test]
fn membership_failure_or_changed_intent_after_room_preflight_cannot_lock_or_move_people() {
    for changed_intent in [false, true] {
        let mut w = world();
        join(&mut w, "a", -10., 0.);
        join(&mut w, "b", -8., 0.);
        w.searches.manual_worker();
        w.meet_event("a", "meet-create", &json!({"requestId":"offer","kind":"meet","targetSessionId":"b"}), 1, true);
        let offer = w.meets.requests.visible("a")[0].clone();
        w.meet_event("b", "meet-action", &json!({"requestId":"accept","offerId":offer.id,"action":"accept","expectedRevision":1}), 2, true);
        for now in [50, 100, 150, 200] {
            w.meet_tick(now);
            if let Some(run) = w.searches.start_job() {
                run(&mut w.searches);
            }
        }
        assert!(w.meet_needs_check());
        if changed_intent {
            w.meet_intent("b");
        }
        w.meet_checked(changed_intent, 250);
        assert!(!w.room_locked("meeting"));
        assert!(w.people["a"].travel.is_none());
        assert!(w.people["b"].travel.is_none());
        assert_eq!(w.meets.requests.get(&offer.id).unwrap().state, "unavailable");
        assert!(w.meets.accepting.is_empty());
    }
}

#[test]
fn dropping_or_replacing_a_meeting_journey_reports_stop_once_and_discards_the_callback() {
    for drop in [false, true] {
        let mut w = world();
        join(&mut w, "a", -10., 0.);
        join(&mut w, "b", -4., 0.);
        w.meet_event("a", "meet-create", &json!({"requestId":"offer","kind":"join-me","targetSessionId":"b"}), 1, true);
        let offer = w.meets.requests.visible("a")[0].clone();
        w.meet_event("b", "meet-action", &json!({"requestId":"accept","offerId":offer.id,"action":"accept","expectedRevision":1}), 2, true);
        frames(&mut w);
        if drop {
            w.drop_input("b");
        } else {
            w.begin_journey("b", Aim::Place { at: Position { x: -6., z: 6. }, double: false }, None, 3);
        }
        let output = frames(&mut w);
        assert_eq!(output.iter().filter(|f| f["event"] == "meet-notice" && f["payload"]["kind"] == "stopped").count(), 1);
        assert!(!w.meets.trips.contains_key("b"));
        w.stop_travel("b", false);
        assert!(frames(&mut w).is_empty());
    }
}
#[test]
fn request_replays_and_terminal_offers_have_reference_bounds() {
    let mut requests = Requests::default();
    let party = |id: &str| Party { username: id.into(), session_id: id.into(), display_name: id.into() };
    let first = requests.create("first", "join-me", party("a"), party("b"), 0, 0, "office", "incarnation").unwrap();
    requests.finish(&first.id, "cancelled");
    for now in 1..=256 {
        let offer = requests.create(&format!("request{now}"), "join-me", party("a"), party("b"), now * 1000, now * 1000, "office", "incarnation").unwrap();
        requests.finish(&offer.id, "cancelled");
    }
    assert_eq!(requests.visible("a").len(), 256);
    assert!(!requests.replay("a", "first"));
    for id in ["a", "c", "d", "e"] {
        assert!(requests.create(id, "join-me", party(id), party("b"), 1_000_000, 1_000_000, "office", "incarnation").is_ok());
    }
    assert_eq!(
        requests.create("full", "join-me", party("f"), party("b"), 1_000_000, 1_000_000, "office", "incarnation").err(),
        Some("This person has too many pending invitations.")
    );
}

#[test]
fn editor_is_unavailable_for_offers_and_sync_but_keeps_conversation_membership() {
    let mut w = world();
    join(&mut w, "a", -10., 0.);
    join(&mut w, "b", -8., 0.);
    w.bind_voice("a", "a", 0);
    w.bind_voice("b", "b", 0);
    w.refresh_voice(1);
    w.meet_event("a", "meet-create", &json!({"requestId":"before","kind":"join-me","targetSessionId":"b"}), 1, true);
    assert_eq!(w.meets.requests.visible("a")[0].state, "pending");
    frames(&mut w);
    w.set_editor(Some("a"));
    w.meet_tick(2);
    assert_eq!(w.meets.requests.visible("a")[0].state, "unavailable");
    assert!(!frames(&mut w).iter().any(|f| f["event"] == "meet-offers" && f["payload"]["requestId"] == "editor-sync"));
    w.meet_event("a", "meet-sync", &json!({}), 3, true);
    assert!(frames(&mut w).is_empty());
    w.meet_event("b", "meet-create", &json!({"requestId":"busy","kind":"join-me","targetSessionId":"a"}), 4, true);
    assert!(frames(&mut w).iter().any(|f| f["payload"]["error"] == problem("not-available", "a")));
    assert!(w.social_event("a", "public-conversations-request", &json!({}), 5, true).is_empty());
    let snapshot = w.social_event("a", "conversation-snapshot-request", &json!({}), 5, true);
    assert!(snapshot.iter().any(|f| f["payload"]["conversation"]["members"].as_array().is_some_and(|members| members.len() == 2)));
    let conversation = w.talk.groups[0].id.clone();
    let replies = w.social_event("a", "approach-conversation", &json!({"conversationId":conversation,"requestId":"delayed"}), 5, true);
    assert!(replies.iter().any(|f| f["payload"]["message"] == "This conversation is no longer available to approach."));
    w.set_editor(None);
    w.meet_event("b", "meet-create", &json!({"requestId":"after","kind":"join-me","targetSessionId":"a"}), 1005, true);
    assert!(w.meets.requests.visible("b").iter().any(|offer| offer.state == "pending"));
}

#[test]
fn editor_does_not_count_as_a_participant_when_selecting_a_meeting_room() {
    let mut w = world();
    join(&mut w, "a", -10., 0.);
    join(&mut w, "b", -8., 0.);
    join(&mut w, "editor", 12., 0.);
    assert!(w.free_meet_rooms("a", "b").is_empty());
    w.set_editor(Some("editor"));
    assert_eq!(w.free_meet_rooms("a", "b").len(), 1);
    w.set_editor(None);
    assert!(w.free_meet_rooms("a", "b").is_empty());
}
