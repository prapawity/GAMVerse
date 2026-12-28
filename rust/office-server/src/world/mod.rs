pub mod events;
mod finished;
pub mod limits;
mod person;
mod projection;
mod recovery;
#[cfg(test)]
mod tests;
pub use finished::FinishedMap;
use office_rules::{
    Position,
    arrival::can_walk_away,
    facing::facing,
    js_math::hypot,
    movement::{Intent, move_player},
    zones::zone_at,
};
use person::{Input, Person, apply_profile};
use projection::Projection;
use serde_json::{Value, json};
use std::collections::{BTreeMap, HashSet};

pub const TICK_INTERVAL_MS: u64 = 50;
const INPUT_TIMEOUT_MS: u64 = 450;
const MARKER_INTERVAL_MS: u64 = 1_000;
const JUMP_DURATION_MS: u64 = 650;
const GHOST_HINT_COOLDOWN_MS: u64 = 3_500;
const BLOCKED_DISTANCE_M: f64 = 0.01;
const LARGE_WORLD_WIDTH_M: f64 = 30.0;
const LARGE_SPAWN_STEP_M: f64 = 2.2;
const SMALL_SPAWN_STEP_M: f64 = 0.94;
const BOUNDARY_INSET_M: f64 = 1.0;
const MIN_SPAWN_SEPARATION_M: f64 = 0.9;
const MAX_CLOSED_PLACES: usize = 20_000;

pub struct World {
    pub map: FinishedMap,
    people: BTreeMap<String, Person>,
    projections: BTreeMap<String, Projection>,
    broadcasts: Vec<Value>,
    directed: BTreeMap<(String, &'static str), Value>,
    next_marker_ms: u64,
    next_recovery_ms: u64,
}
fn event(name: &str, payload: Value) -> Value {
    json!({"type":"event","event":name,"payload":payload})
}
impl World {
    pub fn new(map: FinishedMap) -> Self {
        Self {
            map,
            people: BTreeMap::new(),
            projections: BTreeMap::new(),
            broadcasts: Vec::new(),
            directed: BTreeMap::new(),
            next_marker_ms: 0,
            next_recovery_ms: 0,
        }
    }
    pub fn join(&mut self, id: &str, replace: Option<&str>, profile: &Value, options: &Value, _now_ms: u64) -> bool {
        if self.people.len() >= 1024 && !replace.is_some_and(|id| self.people.contains_key(id)) {
            return false;
        }
        let takeover = replace.and_then(|id| self.people.get(id)).map(|p| p.position);
        let preferred = takeover.or_else(|| {
            let p = options.get("lastPosition")?;
            Some(Position { x: finished::number(p, "x")?, z: finished::number(p, "z")? })
        });
        let occupied: Vec<_> = self.people.iter().filter(|(other, _)| Some(other.as_str()) != replace).map(|(_, p)| p.position).collect();
        let Some(at) = self.spawn(preferred, &occupied) else {
            return false;
        };
        if let Some(id) = replace {
            self.remove(id);
        }
        self.people.insert(id.into(), Person::new(profile, at));
        true
    }
    fn spawn(&self, preferred: Option<Position>, occupied: &[Position]) -> Option<Position> {
        let rules = self.map.rules(false, false);
        let available = |p: Position| {
            p.x.is_finite() && p.z.is_finite() && rules.is_walkable(p) && occupied.iter().all(|o| hypot(o.x - p.x, o.z - p.z) >= MIN_SPAWN_SEPARATION_M)
        };
        let mut closed = HashSet::new();
        let mut first = None;
        let mut consider = |p: Position| {
            if !available(p) {
                return None;
            }
            if first.is_none() {
                first = Some(p);
            }
            if closed.len() > MAX_CLOSED_PLACES {
                return first;
            }
            can_walk_away(p, &rules, &mut closed).then_some(p)
        };
        for p in preferred.into_iter().chain(self.map.spawn_points.iter().copied()) {
            if let Some(at) = consider(p) {
                return Some(at);
            }
        }
        let step = if self.map.width > LARGE_WORLD_WIDTH_M { LARGE_SPAWN_STEP_M } else { SMALL_SPAWN_STEP_M };
        let columns = ((self.map.width - 2.0 * BOUNDARY_INSET_M) / step).floor().max(1.0) as usize;
        let rows = ((self.map.depth - 2.0 * BOUNDARY_INSET_M) / step).floor().max(1.0) as usize;
        for row in 0..rows {
            for column in 0..columns {
                let p = Position {
                    x: -self.map.width / 2.0 + BOUNDARY_INSET_M + column as f64 * step,
                    z: -self.map.depth / 2.0 + BOUNDARY_INSET_M + row as f64 * step,
                };
                if let Some(at) = consider(p) {
                    return Some(at);
                }
            }
        }
        first
    }
    pub fn remove(&mut self, id: &str) {
        if self.people.remove(id).is_some() {
            self.broadcast(event("ghost-mode-status", json!({"sessionId":id,"enabled":false})));
        }
        self.projections.remove(id);
        self.directed.retain(|(recipient, _), _| recipient != id);
    }
    pub fn drop_input(&mut self, id: &str) {
        if let Some(p) = self.people.get_mut(id) {
            p.invalidate();
            p.input = None;
            p.fields["rollingChair"] = json!(false);
            p.fields["ridingHorse"] = json!(false);
        }
    }
    pub fn away(&mut self, id: &str) {
        self.drop_input(id);
        if let Some(p) = self.people.get_mut(id) {
            p.fields["presence"] = json!("away");
            p.fields["handRaised"] = json!(false);
        }
    }
    pub fn restore(&mut self, id: &str, profile: &Value) {
        self.drop_input(id);
        if let Some(p) = self.people.get_mut(id) {
            apply_profile(&mut p.fields, profile);
            p.fields["presence"] = json!("online");
            p.ghost = false;
            p.last_jump_ms = None;
            p.last_hint_ms = None;
        }
        self.free_near(id);
        self.projections.remove(id);
        self.broadcast(event("ghost-mode-status", json!({"sessionId":id,"enabled":false})));
    }
    pub fn expire_status(&mut self, unix_ms: u64) {
        let mut expired = Vec::new();
        for (id, p) in &mut self.people {
            let deadline = p.fields["customStatusExpiresAtMs"].as_f64().unwrap_or(0.0);
            if deadline == 0.0 || deadline > unix_ms as f64 {
                continue;
            }
            p.invalidate();
            p.fields["customStatusText"] = json!("");
            p.fields["customStatusEmoji"] = json!("");
            p.fields["customStatusExpiresAtMs"] = json!(0);
            expired.push(event("user-status", json!({"sessionId":id,"status":p.fields["status"],"customStatus":null})));
        }
        for frame in expired {
            self.broadcast(frame);
        }
    }
    pub fn set_role(&mut self, id: &str, role: &str) {
        if let Some(p) = self.people.get_mut(id) {
            p.invalidate();
            p.fields["isMaintainer"] = json!(role == "maintainer");
        }
    }
    pub fn position(&self, id: &str) -> Option<(f64, f64)> {
        self.people.get(id).map(|p| (p.position.x, p.position.z))
    }
    pub fn event(&mut self, id: &str, name: &str, payload: &Value, now_ms: u64) -> Vec<Value> {
        let Some(p) = self.people.get_mut(id) else {
            return vec![];
        };
        if name == "request-spatial-state" {
            let current = zone_at(p.position, &self.map.zones, p.zone_id.as_deref());
            let zone = current.and_then(|current| self.map.zone_metadata.iter().find(|zone| zone["id"] == current.id));
            let (id, kind, name) =
                zone.map_or((Value::Null, "public", ""), |z| (z["id"].clone(), z["kind"].as_str().unwrap_or("public"), z["name"].as_str().unwrap_or("")));
            return vec![event("media-zone", json!({"zoneId":id,"kind":kind,"name":name,"locked":false}))];
        }
        if name == "return-to-desk" {
            // Validated desk requests use the reference admission budget. Travel stays deferred.
            let _ = p.teleport_limiter.admit(now_ms);
            return vec![];
        }
        p.invalidate();
        match name {
            "input" if p.online() => {
                let Some(x) = finished::number(payload, "x").filter(|v| v.abs() <= 1.0) else {
                    return vec![];
                };
                let Some(z) = finished::number(payload, "z").filter(|v| v.abs() <= 1.0) else {
                    return vec![];
                };
                p.input = Some(Input {
                    intent: Intent { x, z, facing_yaw: payload.get("facingYaw").and_then(Value::as_f64).filter(|v| v.is_finite()) },
                    sprint: payload["sprint"] == true,
                    at_ms: now_ms,
                });
                if let Some(seq) = payload.get("moveSeq").and_then(Value::as_u64).filter(|v| *v > 0 && *v <= u32::MAX as u64) {
                    p.fields["lastMoveSeq"] = json!(seq);
                }
                if x != 0.0 || z != 0.0 {
                    p.fields["rollingChair"] = json!(false);
                    p.fields["sittingPropId"] = json!("");
                }
            }
            "jump" if payload == true && p.online() && p.last_jump_ms.is_none_or(|at| now_ms.saturating_sub(at) >= JUMP_DURATION_MS) => {
                p.last_jump_ms = Some(now_ms);
                self.broadcast(event("player-jump", json!({"sessionId":id})));
            }
            "ghost-mode" => {
                let Some(enabled) = payload.get("enabled").and_then(Value::as_bool) else {
                    return vec![];
                };
                p.ghost = enabled;
                if !enabled {
                    self.free_near(id);
                }
                self.broadcast(event("ghost-mode-status", json!({"sessionId":id,"enabled":enabled})));
            }
            _ => {}
        }
        vec![]
    }
    pub fn tick(&mut self, now_ms: u64) {
        self.recover_blocked(now_ms);
        for (id, person) in &mut self.people {
            if !person.online() {
                continue;
            }
            if let Some(input) = person.input {
                let intent = if now_ms.saturating_sub(input.at_ms) > INPUT_TIMEOUT_MS { Intent::default() } else { input.intent };
                let rules = self.map.rules(person.ghost, input.sprint);
                let next = move_player(person.position, intent, TICK_INTERVAL_MS as f64 / 1000.0, &rules);
                if !person.ghost
                    && (intent.x != 0.0 || intent.z != 0.0)
                    && person.last_hint_ms.is_none_or(|at| now_ms.saturating_sub(at) >= GHOST_HINT_COOLDOWN_MS)
                {
                    let free = move_player(person.position, intent, TICK_INTERVAL_MS as f64 / 1000.0, &self.map.rules(true, input.sprint));
                    if hypot(free.x - next.x, free.z - next.z) > BLOCKED_DISTANCE_M {
                        person.last_hint_ms = Some(now_ms);
                        self.directed.insert((id.clone(), "ghost-mode-hint"), event("ghost-mode-hint", json!({})));
                    }
                }
                let rotation = facing(intent, false, false, person.rotation);
                if next != person.position || rotation != person.rotation {
                    person.invalidate();
                }
                person.position = next;
                person.rotation = rotation;
                person.fields["x"] = json!(person.position.x);
                person.fields["z"] = json!(person.position.z);
                person.fields["rotation"] = json!(person.rotation);
            }
            let next_zone = zone_at(person.position, &self.map.zones, person.zone_id.as_deref()).map(|z| z.id.clone());
            if next_zone != person.zone_id {
                person.zone_id = next_zone;
                let zone = person.zone_id.as_deref().and_then(|id| self.map.zone_metadata.iter().find(|z| z["id"] == id));
                let payload = zone.map_or(
                    json!({"zoneId":null,"kind":"public","name":"","locked":false}),
                    |z| json!({"zoneId":z["id"],"kind":z["kind"],"name":z["name"],"locked":false}),
                );
                self.directed.insert((id.clone(), "media-zone"), event("media-zone", payload));
            }
            if now_ms >= self.next_marker_ms {
                person.invalidate();
                person.fields["markerX"] = json!(person.position.x);
                person.fields["markerZ"] = json!(person.position.z);
                person.fields["markerRotation"] = json!(person.rotation);
            }
        }
        if now_ms >= self.next_marker_ms {
            self.next_marker_ms = now_ms.saturating_add(MARKER_INTERVAL_MS);
        }
    }
    fn broadcast(&mut self, frame: Value) {
        // The owner drains after each command. If misused, drop the newest transient signal.
        if self.broadcasts.len() < 1024 {
            self.broadcasts.push(frame);
        }
    }
    pub fn take_directed(&mut self) -> Vec<(String, Value)> {
        std::mem::take(&mut self.directed).into_iter().map(|((id, _), frame)| (id, frame)).collect()
    }
    pub fn take_broadcasts(&mut self) -> Vec<Value> {
        std::mem::take(&mut self.broadcasts)
    }
    pub fn standing(&self) -> Value {
        let mut names = BTreeMap::new();
        let mut people = Vec::new();
        for person in self.people.values().filter(|p| p.online()) {
            let username = person.fields["username"].as_str().unwrap_or("");
            names.insert(username, person.fields["displayName"].as_str().unwrap_or(username));
            if !person.ghost {
                people.push(json!({"username":username,"x":person.position.x,"z":person.position.z}));
            }
        }
        let mut names: Vec<_> = names.values().copied().collect();
        names.sort_unstable();
        json!({"names":names,"people":people})
    }
}
