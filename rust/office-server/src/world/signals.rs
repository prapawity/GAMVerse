//! Transient person state is typed, bounded by the session lifetime and shared by every observer.
use super::{World, event};
use serde::Deserialize;
use serde_json::{Value, json};
use std::sync::{Arc, OnceLock};

const SIGNAL_MIN_INTERVAL_MS: u64 = 150;
const REACTION_MIN_INTERVAL_MS: u64 = 1_000;
const WAVE_INTERVAL_MS: u64 = 900;
const HAND_RAISE_MAX_DURATION_MS: u64 = 60_000;
const TRACER_RADIUS_M: f64 = 100.;

pub(super) struct Shot {
    shooter: String,
    weapon: String,
    start: [f64; 3],
    end: [f64; 3],
}
impl Shot {
    pub(super) fn frame(&self) -> Value {
        // JavaScript sends whole coordinates as integers.
        let component = |n: f64| if n.fract() == 0. { json!(n as i64) } else { json!(n) };
        let point = |[x, y, z]: [f64; 3]| json!({"x":component(x),"y":component(y),"z":component(z)});
        event("blaster-shot", json!({"shooterSessionId":self.shooter,"weaponId":self.weapon,"start":point(self.start),"end":point(self.end)}))
    }
}

#[derive(Clone, Default, PartialEq)]
pub(super) struct Signals {
    pub pet: String,
    pub weapon: String,
    pub dancing: bool,
    pub hand_raised: bool,
    pub gesture: String,
    pub gesture_started_ms: f64,
    pub thing: String,
    hand_until_ms: Option<u64>,
    last_gesture_ms: Option<u64>,
    last_thing_ms: Option<u64>,
    last_reaction_ms: Option<u64>,
    last_wave_ms: Option<u64>,
    last_shot_ms: Option<u64>,
}
impl Signals {
    pub fn stand_for_movement(&mut self) {
        self.dancing = false;
        self.clear_walking_gesture();
    }
    pub fn clear_walking_gesture(&mut self) {
        if catalog().gestures.iter().any(|g| g.id == self.gesture && g.looping) {
            self.gesture.clear();
            self.gesture_started_ms = 0.;
        }
    }
}
#[derive(Default, Deserialize)]
struct Catalog {
    characters: Vec<String>,
    pets: Vec<String>,
    weapons: Vec<Weapon>,
    gestures: Vec<Gesture>,
    things: Vec<String>,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Weapon {
    id: String,
    kind: String,
    range_m: f64,
    cooldown_ms: u64,
}
#[derive(Deserialize)]
struct Gesture {
    id: String,
    looping: bool,
}
static CATALOG: OnceLock<Catalog> = OnceLock::new();
fn catalog() -> &'static Catalog {
    CATALOG.get_or_init(|| serde_json::from_str(include_str!("../../tests/signals.json")).unwrap_or_default())
}
pub(super) fn initialize() {
    let _ = catalog();
}
pub fn preset_character(id: &str) -> bool {
    catalog().characters.iter().any(|v| v == id)
}
fn accepts(previous: Option<u64>, now: u64, interval: u64) -> bool {
    previous.is_none_or(|at| now.saturating_sub(at) >= interval)
}
impl World {
    pub(super) fn expire_signals(&mut self, now: u64) {
        for p in self.people.values_mut() {
            if p.signals.hand_until_ms.is_some_and(|until| now >= until) {
                p.signals.hand_raised = false;
                p.signals.hand_until_ms = None;
            }
        }
    }
    pub fn apply_character(&mut self, id: &str, character: &str) {
        if let Some(p) = self.people.get_mut(id) {
            Arc::make_mut(&mut p.profile).character_id = character.into();
        }
    }
    pub fn apply_nickname(&mut self, id: &str, nickname: Option<&str>) {
        if let Some(p) = self.people.get_mut(id) {
            let profile = Arc::make_mut(&mut p.profile);
            profile.display_name = nickname.map(str::trim).filter(|v| !v.is_empty()).unwrap_or(&profile.username).into();
        }
    }
    pub(super) fn signal_event(&mut self, id: &str, name: &str, payload: &Value, now: u64) -> Option<Vec<Value>> {
        if !matches!(name, "reaction" | "hand-raise" | "dance" | "gesture" | "thing" | "pet" | "weapon-equip" | "blaster-shot" | "wave") {
            return None;
        }
        if !crate::protocol::valid_event(name, payload, true) {
            return Some(vec![]);
        }
        if name == "wave" {
            return Some(self.wave(id, payload, now));
        }
        if name == "blaster-shot" {
            self.shot(id, payload, now);
            return Some(vec![]);
        }
        let Some(p) = self.people.get_mut(id) else { return Some(vec![]) };
        match name {
            "pet" => {
                if let Some(v) = payload.as_str().filter(|v| v.is_empty() || catalog().pets.iter().any(|p| p == v)) {
                    p.signals.pet = v.into();
                }
            }
            "weapon-equip" => {
                if let Some(v) = payload.as_str().filter(|v| v.is_empty() || catalog().weapons.iter().any(|w| w.id == *v)) {
                    p.signals.weapon = v.into();
                }
            }
            "reaction" if accepts(p.signals.last_reaction_ms, now, REACTION_MIN_INTERVAL_MS) => {
                p.signals.last_reaction_ms = Some(now);
                self.queue_broadcast(super::notices::Broadcast::Reaction { id: id.into(), emoji: payload["emoji"].as_str().unwrap_or_default().into() });
            }
            "hand-raise" => {
                let raised = payload["raised"] == true;
                if raised && p.signals.hand_raised && p.signals.hand_until_ms.is_some() {
                    return Some(vec![]);
                }
                p.signals.hand_raised = raised;
                p.signals.hand_until_ms = raised.then(|| now.saturating_add(HAND_RAISE_MAX_DURATION_MS));
            }
            "dance" if p.online() => {
                p.signals.dancing = !p.signals.dancing && !p.mount.driving() && p.sitting.is_none() && !p.riding_horse;
                if p.signals.dancing {
                    p.signals.gesture.clear();
                    p.signals.gesture_started_ms = 0.;
                }
            }
            "gesture" | "thing" if p.online() => {
                let value = payload["id"].as_str().unwrap_or_default();
                if name == "gesture" {
                    if !value.is_empty() && !catalog().gestures.iter().any(|g| g.id == value) {
                        return Some(vec![]);
                    }
                    if !value.is_empty() && !accepts(p.signals.last_gesture_ms, now, SIGNAL_MIN_INTERVAL_MS) {
                        return Some(vec![]);
                    }
                    if !value.is_empty() {
                        p.signals.last_gesture_ms = Some(now);
                    }
                    p.signals.gesture = value.into();
                    p.signals.gesture_started_ms = if value.is_empty() { 0. } else { (self.talk.epoch_ms.saturating_add(now)) as f64 };
                    if !value.is_empty() {
                        p.signals.dancing = false;
                    }
                } else {
                    if !value.is_empty() && !catalog().things.iter().any(|g| g == value) {
                        return Some(vec![]);
                    }
                    if !value.is_empty() && !accepts(p.signals.last_thing_ms, now, SIGNAL_MIN_INTERVAL_MS) {
                        return Some(vec![]);
                    }
                    if !value.is_empty() {
                        p.signals.last_thing_ms = Some(now);
                    }
                    p.signals.thing = value.into();
                }
            }
            _ => {}
        }
        Some(vec![])
    }
    fn wave(&mut self, id: &str, payload: &Value, now: u64) -> Vec<Value> {
        let Some(target) = payload["targetSessionId"].as_str().filter(|target| *target != id) else { return vec![] };
        let Some(sender) = self.people.get_mut(id) else { return vec![] };
        if !accepts(sender.signals.last_wave_ms, now, WAVE_INTERVAL_MS) {
            return vec![];
        }
        sender.signals.last_wave_ms = Some(now);
        let sender_profile = sender.profile.clone();
        let person = self.people.get(target);
        let target_name = person.map(|p| p.profile.display_name.clone());
        if !person.is_some_and(|p| p.online()) {
            return vec![event("wave-status", json!({"status":"not-here","targetName":target_name}))];
        }
        let waiting = person.is_some_and(|p| matches!(p.profile.status.as_str(), "do-not-disturb" | "away" | "in-meeting"));
        let name = if sender_profile.display_name.is_empty() { &sender_profile.username } else { &sender_profile.display_name };
        self.tell(target, super::Notice::Wave { sender: id.into(), username: sender_profile.username.clone(), name: name.clone() });
        vec![event("wave-status", json!({"status":if waiting {"waiting"} else {"sent"},"targetName":target_name}))]
    }
    fn shot(&mut self, id: &str, payload: &Value, now: u64) {
        let Some(shooter) = self.people.get(id) else { return };
        let Some(action) = catalog().weapons.iter().find(|w| w.id == shooter.signals.weapon) else { return };
        if shooter.signals.last_shot_ms.is_some_and(|at| now.saturating_sub(at) < action.cooldown_ms) {
            return;
        }
        let read = |v: &Value| Some([v["x"].as_f64()?, v["y"].as_f64()?, v["z"].as_f64()?]);
        let Some(start) = read(&payload["start"]) else { return };
        let Some(end) = read(&payload["end"]) else { return };
        let scene = [shooter.position.x + self.map.width / 2., shooter.position.z + self.map.depth / 2.];
        if (start[0] - scene[0]).hypot(start[2] - scene[1]) > 4. || !(0. ..=8.).contains(&start[1]) {
            return;
        }
        let ray = [end[0] - start[0], end[1] - start[1], end[2] - start[2]];
        let length_sq = ray.iter().map(|v| v * v).sum::<f64>();
        if !(0.2..=action.range_m).contains(&length_sq.sqrt()) {
            return;
        }
        let weapon = shooter.signals.weapon.clone();
        let position = shooter.position;
        let zone = shooter.zone_id.clone();
        let user = shooter.profile.username.clone();
        if let Some(shooter) = self.people.get_mut(id) {
            shooter.signals.last_shot_ms = Some(now);
        }
        let tracer = Arc::new(Shot { shooter: id.into(), weapon, start, end });
        for (recipient, p) in &self.people {
            if recipient != id && p.online() && (p.position.x - position.x).hypot(p.position.z - position.z) <= TRACER_RADIUS_M {
                self.directed.push((recipient.clone(), super::Notice::Shot(tracer.clone())));
            }
        }
        let Some(target_id) = payload["targetSessionId"].as_str().filter(|t| *t != id) else { return };
        let Some(target) = self.people.get(target_id).filter(|t| t.online() && t.zone_id == zone) else { return };
        let center = [target.position.x + self.map.width / 2., 1., target.position.z + self.map.depth / 2.];
        if matches!(action.kind.as_str(), "blade" | "staff") && (center[0] - scene[0]).hypot(center[2] - scene[1]) > action.range_m + 1. {
            return;
        }
        if length_sq < 0.01 {
            return;
        }
        let projection = ((center[0] - start[0]) * ray[0] + (center[1] - start[1]) * ray[1] + (center[2] - start[2]) * ray[2]) / length_sq;
        if !(0. ..=1.).contains(&projection) {
            return;
        }
        let closest = [start[0] + ray[0] * projection, start[1] + ray[1] * projection, start[2] + ray[2] * projection];
        if (center[0] - closest[0]).hypot(center[2] - closest[2]) > 1.6 || ((center[1] - closest[1]).abs() - 0.9).max(0.) > 0.9 {
            return;
        }
        self.directed.push((target_id.into(), super::Notice::Hit(user)));
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::world::tests::{join, world};
    #[test]
    fn independent_signal_limits_clear_immediately_and_raise_does_not_extend() {
        let mut w = world();
        join(&mut w, "a", 0., 0.);
        w.event("a", "gesture", &json!({"id":"read"}), 1000);
        w.event("a", "thing", &json!({"id":"coffee"}), 1000);
        assert_eq!(w.people["a"].signals.gesture, "read");
        assert_eq!(w.people["a"].signals.thing, "coffee");
        w.event("a", "gesture", &json!({"id":"wave"}), 1100);
        assert_eq!(w.people["a"].signals.gesture, "read");
        w.event("a", "gesture", &json!({"id":""}), 1100);
        assert!(w.people["a"].signals.gesture.is_empty());
        w.event("a", "hand-raise", &json!({"raised":true}), 1000);
        w.event("a", "hand-raise", &json!({"raised":true}), 60_999);
        w.expire_signals(61_000);
        assert!(!w.people["a"].signals.hand_raised);
        w.event("a", "hand-raise", &json!({"raised":true}), 61_001);
        w.event("a", "hand-raise", &json!({"raised":false}), 61_002);
        assert_eq!(w.people["a"].signals.hand_until_ms, None);
    }
    #[test]
    fn movement_clears_looping_gestures_and_dance_but_keeps_single_gestures_and_things() {
        let mut w = world();
        join(&mut w, "a", 0., 0.);
        for (gesture, cleared) in [("read", true), ("wave", false)] {
            w.event("a", "gesture", &json!({"id":gesture}), 1000);
            w.event("a", "thing", &json!({"id":"coffee"}), 1000);
            w.event("a", "input", &json!({"x":1,"z":0}), 1100);
            assert_eq!(w.people["a"].signals.gesture.is_empty(), cleared);
            assert_eq!(w.people["a"].signals.thing, "coffee");
            w.people.get_mut("a").unwrap().signals.last_gesture_ms = None;
        }
        w.event("a", "dance", &json!({"toggle":true}), 1200);
        assert!(w.people["a"].signals.dancing);
        w.event("a", "input", &json!({"x":1,"z":0}), 1300);
        assert!(!w.people["a"].signals.dancing);
    }
    #[test]
    fn catalog_and_profile_updates_only_admit_reference_ids() {
        let mut w = world();
        join(&mut w, "a", 0., 0.);
        assert!(preset_character("character-male-b"));
        assert!(!preset_character("forged"));
        for (event, value) in [("pet", "animal-cat"), ("weapon-equip", "weapon-bow")] {
            w.event("a", event, &json!(value), 1000);
            w.event("a", event, &json!("forged"), 1001);
        }
        assert_eq!(w.people["a"].signals.pet, "animal-cat");
        assert_eq!(w.people["a"].signals.weapon, "weapon-bow");
        w.apply_nickname("a", Some("  Alice  "));
        w.apply_character("a", "character-male-b");
        assert_eq!(w.people["a"].profile.display_name, "Alice");
        assert_eq!(w.people["a"].profile.character_id, "character-male-b");
        w.sample_status("a", &json!({"status":"toilet","customStatus":{"text":"Lunch","emoji":"🥗","expiresAtMs":2000}}), Some("press"), 1000);
        assert_eq!(w.people["a"].profile.status, "toilet");
        w.expire_status(2000);
        assert!(w.people["a"].profile.custom_status_text.is_empty());
        assert_eq!(w.people["a"].profile.status, "toilet");
    }
    #[test]
    fn wave_matches_interruption_policy_and_only_target_receives_notification() {
        let mut w = world();
        join(&mut w, "a", 0., 0.);
        join(&mut w, "b", 1., 0.);
        join(&mut w, "c", 2., 0.);
        w.sample_status("b", &json!({"status":"do-not-disturb","customStatus":null}), None, 0);
        let answer = w.event("a", "wave", &json!({"targetSessionId":"b"}), 1000);
        assert_eq!(answer[0]["payload"]["status"], "waiting");
        let notifications: Vec<_> = w.take_directed().into_iter().filter(|(_, f)| f["event"] == "wave-notification").collect();
        assert_eq!(notifications.len(), 1);
        assert_eq!(notifications[0].0, "b");
        assert!(w.event("a", "wave", &json!({"targetSessionId":"b"}), 1001).is_empty());
        w.away("b");
        assert_eq!(w.event("a", "wave", &json!({"targetSessionId":"b"}), 1900)[0]["payload"]["status"], "not-here");
        w.remove("a");
        join(&mut w, "a", 0., 0.);
        assert_eq!(w.people["a"].signals.last_wave_ms, None);
    }
    #[test]
    fn reference_shot_corpus_matches_each_recipient_and_payload() {
        let cases: Value = serde_json::from_str(include_str!("../../tests/signal-shots.json")).unwrap();
        for case in cases.as_array().unwrap() {
            let mut w = world();
            join(&mut w, "a", 0., 0.);
            join(&mut w, "b", case["targetX"].as_f64().unwrap(), 0.);
            join(&mut w, "far", 150., 0.);
            w.people.get_mut("a").unwrap().zone_id = None;
            w.people.get_mut("b").unwrap().zone_id = case["zone"].as_str().map(str::to_owned);
            w.take_directed();
            w.event("a", "weapon-equip", &case["weapon"], 1000);
            w.event("a", "blaster-shot", &case["payload"], 1000);
            let got: Vec<_> = w
                .take_directed()
                .into_iter()
                .filter(|(_, frame)| matches!(frame["event"].as_str(), Some("blaster-shot" | "blaster-hit")))
                .map(|(id, frame)| json!({"id":id,"event":frame["event"],"payload":frame["payload"]}))
                .collect();
            assert_eq!(json!(got), case["received"], "{}", case["name"]);
        }
    }
    #[test]
    fn live_status_change_cancels_pending_restroom_journey() {
        let mut w = world();
        join(&mut w, "a", 0., 0.);
        Arc::make_mut(&mut w.map).restrooms.push(office_rules::zones::VoiceZone { id: "wc".into(), x: -6., z: -6., width: 4., depth: 4. });
        w.sample_status("a", &json!({"status":"toilet","customStatus":null}), None, 0);
        w.event("a", "auto-move-to-restroom", &json!({"requestId":"wc"}), 0);
        assert!(w.people["a"].travel.is_some());
        w.take_directed();
        w.sample_status("a", &json!({"status":"available","customStatus":null}), Some("leave-wc"), 1);
        assert!(w.people["a"].travel.is_none());
        assert!(
            w.take_directed()
                .iter()
                .any(|(_, frame)| frame["event"] == "auto-move-status" && frame["payload"]["status"] == "cancelled" && frame["payload"]["requestId"] == "wc")
        );
    }
    #[test]
    fn shots_keep_tracers_nearby_and_hits_in_authoritative_zone() {
        let mut w = world();
        join(&mut w, "a", 0., 0.);
        join(&mut w, "b", 1., 0.);
        join(&mut w, "far", 150., 0.);
        w.event("a", "weapon-equip", &json!("blaster-a"), 1000);
        let x = w.map.width / 2.;
        let z = w.map.depth / 2.;
        let shot = json!({"start":{"x":x,"y":1.,"z":z},"end":{"x":x+2.,"y":1.,"z":z},"targetSessionId":"b"});
        w.event("a", "blaster-shot", &shot, 1000);
        let frames = w.take_directed();
        assert!(frames.iter().any(|(id, f)| id == "b" && f["event"] == "blaster-hit"));
        assert!(frames.iter().any(|(id, f)| id == "b" && f["event"] == "blaster-shot"));
        assert!(!frames.iter().any(|(id, f)| id == "far" && f["event"] == "blaster-shot"));
        w.event("a", "blaster-shot", &shot, 1100);
        assert!(!w.take_directed().iter().any(|(_, f)| f["event"] == "blaster-shot"));
        w.people.get_mut("b").unwrap().zone_id = Some("other".into());
        w.event("a", "blaster-shot", &shot, 1220);
        assert!(!w.take_directed().iter().any(|(_, f)| f["event"] == "blaster-hit"));
        let mut bad = shot.clone();
        bad["start"]["x"] = json!(x + 8.);
        w.event("a", "blaster-shot", &bad, 1440);
        assert!(!w.take_directed().iter().any(|(_, f)| f["event"] == "blaster-hit"));
    }
}
