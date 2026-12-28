//! Drive commands through the room boundary. Jobs complete exactly when the
//! test releases them, so occupancy and moving blockers can change in flight.
use super::*;
use crate::protocol::encode_server;
use office_rules::{
    collision::{Blocker, BlockerGrid},
    js_math::hypot,
};

const SEAT: &str = "seat::seat:0";
fn fixture() -> FinishedMap {
    let mut input: Value = serde_json::from_str(include_str!("../../../tests/finished-map.json")).expect("fixture");
    input["vehicles"] = json!([{"id":"horse","vehicleId":"mount-horse","x":0,"z":-10,"rotation":0,
        "width":0.9,"depth":2.2,"clearanceM":0.25,"collision":true,"drivable":true}]);
    FinishedMap::parse(&input).expect("resolved fixture")
}
fn office() -> World {
    let mut w = World::new(fixture());
    w.searches.manual_worker();
    w
}
fn work(w: &mut World) {
    w.searches.start_job().expect("expected route search")(&mut w.searches);
}
fn events(w: &mut World, id: &str, kind: &str) -> Vec<Value> {
    w.take_directed()
        .into_iter()
        .filter_map(|(who, event)| {
            assert!(encode_server(&event).is_some(), "{event}");
            (who == id && event["event"] == kind).then(|| event["payload"].clone())
        })
        .collect()
}
fn ask(w: &mut World, id: &str, now: u64) {
    w.event(id, "sit", &json!({"seatId":SEAT,"requestId":"chosen"}), now);
    work(w);
}
fn mount(w: &mut World, id: &str) {
    w.event(id, "vehicle-interact", &json!({"propId":"horse","vehicleId":"forged"}), 0);
    assert_eq!(events(w, id, "vehicle-interact-status"), [json!({"status":"entered","vehicleId":"mount-horse"})]);
}
fn driver() -> World {
    let mut w = office();
    join(&mut w, "d", -2., -10.);
    mount(&mut w, "d");
    w
}
fn drive(w: &mut World) {
    w.event("d", "input", &json!({"x":-1,"z":0,"sprint":true,"facingYaw":1.2}), 0);
    for i in 1..=5 {
        w.tick(i * 50);
    }
    let p = &w.people["d"];
    assert!((p.position.x + 7.25).abs() < 1e-8);
    assert_eq!(p.rotation, -std::f64::consts::FRAC_PI_2);
    assert_eq!(p.vehicle.x, p.position.x as f32);
    assert_eq!(p.vehicle.rotation, p.rotation as f32);
}
fn walkable(w: &World, x: f64, z: f64) -> bool {
    w.vehicles.rules(&w.map, None, false, false).is_walkable(Position { x, z })
}

mod mounts;
mod overlay;
mod seats;
mod travel;
