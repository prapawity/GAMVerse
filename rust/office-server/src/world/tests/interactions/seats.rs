use super::*;

#[test]
fn offers_are_stationary_deduplicated_and_withdrawn_on_occupancy_or_movement() {
    let mut w = office();
    join(&mut w, "a", 0., 11.);
    join(&mut w, "b", 1., 10.);
    w.tick(50);
    assert_eq!(events(&mut w, "a", "seat-offer"), [json!({"seatId":SEAT,"lie":false})]);
    assert!(w.people["a"].sitting.is_none());
    w.tick(300);
    assert!(w.take_directed().is_empty());
    assert!(w.take_seat("b", 0));
    w.tick(549);
    assert!(events(&mut w, "a", "seat-offer").is_empty());
    w.tick(550);
    assert_eq!(events(&mut w, "a", "seat-offer"), [Value::Null]);
    w.event("b", "stand", &json!({}), 551);
    w.tick(800);
    assert_eq!(events(&mut w, "a", "seat-offer").len(), 1);
    w.event("a", "input", &json!({"x":1,"z":0}), 801);
    w.tick(850);
    assert_eq!(events(&mut w, "a", "seat-offer"), [Value::Null]);
}

#[test]
fn no_offer_through_wall_or_across_rooms_and_a_bed_offers_to_lie_down() {
    for kind in ["wall", "room", "bed"] {
        let mut map = fixture();
        map.seats[0].bed = true;
        match kind {
            "wall" => map.ghost = BlockerGrid::new(vec![Blocker { x: 0., z: 10.5, width: 6., depth: 0.2, ..Default::default() }]),
            "room" => map.recovery_zones.push(office_rules::zones::VoiceZone { id: "bedroom".into(), x: 0., z: 10., width: 5., depth: 1. }),
            _ => {}
        }
        let mut w = World::new(map);
        join(&mut w, "a", 0., 11.);
        w.tick(50);
        assert_eq!(events(&mut w, "a", "seat-offer"), if kind == "bed" { vec![json!({"seatId":SEAT,"lie":true})] } else { vec![] });
    }
}

#[test]
fn far_sit_mounts_only_after_search_then_uses_the_approach_and_movement_stands() {
    let mut w = office();
    join(&mut w, "a", -18., 10.);
    ask(&mut w, "a", 0);
    assert!(!w.people["a"].riding_horse);
    w.tick(50);
    assert!(w.people["a"].riding_horse);
    w.event("a", "rollingChair", &json!({"toggle":true}), 50);
    assert!(w.people["a"].riding_horse);
    for now in (100..=2000).step_by(50) {
        w.tick(now);
    }
    let status = events(&mut w, "a", "auto-move-status");
    assert_eq!(status.len(), 2);
    assert_eq!(status[0]["status"], "started");
    assert_eq!(status[1]["status"], "arrived");
    assert_eq!(status[1]["aim"], "seat");
    assert_eq!(status[1]["requestId"], "chosen");
    let p = &w.people["a"];
    assert_eq!(p.sitting.as_deref(), Some(SEAT));
    assert!(!p.riding_horse);
    assert!((p.position.x + 0.6575).abs() < 0.035);
    assert!((p.rotation - std::f64::consts::FRAC_PI_2).abs() < 0.01);
    w.event("a", "input", &json!({"x":0,"z":0,"facingYaw":0}), 2000);
    w.tick(2050);
    assert_eq!(w.people["a"].sitting.as_deref(), Some(SEAT));
    assert!(w.people["a"].rotation > 1.);
    w.event("a", "input", &json!({"x":1,"z":0}), 2050);
    assert!(w.people["a"].sitting.is_none());
    w.event("a", "input", &json!({"x":0,"z":0}), 2051);
    w.tick(2100);
    assert!(w.people["a"].sitting.is_none());
}

#[test]
fn concurrent_seat_searches_compete_on_arrival_then_standing_frees_the_seat() {
    let mut w = office();
    join(&mut w, "late", -18., 10.);
    join(&mut w, "first", 0., 11.);
    ask(&mut w, "late", 0);
    ask(&mut w, "first", 0);
    for now in (50..=2000).step_by(50) {
        w.tick(now);
    }
    let refusal = json!({"aim":"seat","status":"unreachable","reason":"seat-taken","requestId":"chosen"});
    assert_eq!(events(&mut w, "late", "auto-move-status")[1], refusal);
    assert!(!w.people["late"].riding_horse);
    assert!(w.people["late"].sitting.is_none());
    assert_eq!(w.people["first"].sitting.as_deref(), Some(SEAT));
    ask(&mut w, "late", 2000);
    w.tick(2050);
    assert_eq!(events(&mut w, "late", "auto-move-status"), [refusal]);
    w.event("first", "stand", &json!({}), 2100);
    ask(&mut w, "late", 2500);
    w.tick(2550);
    assert_eq!(w.people["late"].sitting.as_deref(), Some(SEAT));
}

#[test]
fn a_seat_is_opt_in_and_refusals_and_deferred_desk_answers_keep_the_request() {
    let mut w = office();
    join(&mut w, "a", 0., 11.);
    w.event("a", "auto-move", &json!({"x":0,"z":10}), 0);
    work(&mut w);
    w.tick(50);
    w.tick(100);
    assert!(w.people["a"].sitting.is_none());
    assert_eq!(events(&mut w, "a", "auto-move-status").last().expect("arrival")["status"], "arrived");
    for (now, reference, reason) in [(500, "unknown", "seat-taken"), (500, "seat", "no-space"), (1000, "seat::seat:00", "no-space")] {
        w.event("a", "sit", &json!({"seatId":reference,"requestId":"x"}), now);
        if reason == "no-space" {
            work(&mut w);
            w.tick(now + 50);
        }
        assert_eq!(events(&mut w, "a", "auto-move-status"), [json!({"aim":"seat","requestId":"x","status":"unreachable","reason":reason})]);
    }
    for i in 0..9 {
        let r = w.event("a", "return-to-desk", &json!({"deskId":"12345678-1234-4234-9234-123456789abc","requestId":"desk"}), 1000);
        assert_eq!(r[0]["payload"]["status"], "unreachable");
        assert_eq!(r[0]["payload"]["requestId"], "desk");
        assert_eq!(r[0]["payload"]["message"], if i == 8 { "Desk lookup is busy. Try again shortly." } else { "Desk travel is unavailable." });
    }
}

#[test]
fn drop_preserves_the_seat_away_opens_it_return_resumes_it_takeover_and_leave_release_it() {
    let mut w = office();
    join(&mut w, "a", 0., 11.);
    join(&mut w, "b", 1., 10.);
    assert!(w.take_seat("a", 0));
    w.drop_input("a");
    assert!(!w.take_seat("b", 0));
    assert!(w.restore("a", &json!({})));
    assert_eq!(w.people["a"].sitting.as_deref(), Some(SEAT));
    w.away("a");
    assert!(w.take_seat("b", 0));
    // The reference restores the avatar verbatim even if the seat was
    // claimed during absence. A subsequent stand releases only that avatar.
    assert!(w.restore("a", &json!({})));
    assert_eq!(w.people["a"].sitting.as_deref(), Some(SEAT));
    assert_eq!(w.people["b"].sitting.as_deref(), Some(SEAT));
    w.remove("b");
    assert!(w.join("next", Some("a"), &json!({"username":"a"}), &json!({}), 50));
    assert_eq!(w.position("next"), Some((0., 11.)));
    assert!(w.people["next"].sitting.is_none());
    assert!(w.take_seat("next", 0));
    w.remove("next");
    join(&mut w, "a", 0., 11.);
    assert!(w.take_seat("a", 0));
}
