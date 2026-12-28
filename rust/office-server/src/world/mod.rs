pub mod events;
mod fields;
mod finished;
mod following;
mod journeys;
pub mod limits;
mod notices;
mod person;
mod progress;
mod projection;
mod recovery;
mod searches;
#[cfg(test)]
mod tests;
mod travel;
use crate::protocol::{MAX_PEOPLE, SESSION_ID_BYTES};
pub use finished::FinishedMap;
use notices::Notice;
use office_rules::{
    Position,
    arrival::can_walk_away,
    facing::facing,
    js_math::hypot,
    movement::{Intent, move_player, move_player_with_collision},
    zones::zone_at,
};
use person::{Input, Person, Pose};
pub use projection::{Projection, Snapshot};
use serde_json::{Value, json};
use std::collections::{BTreeMap, HashSet};
use std::sync::Arc;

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
    pub map: Arc<FinishedMap>,
    searches: searches::Searches,
    people: BTreeMap<String, Person>,
    roster: Option<Arc<[String]>>,
    broadcasts: Vec<Value>,
    directed: Vec<(String, Notice)>,
    next_marker_ms: u64,
    next_recovery_ms: u64,
}
fn event(name: &str, payload: Value) -> Value {
    json!({"type":"event","event":name,"payload":payload})
}
impl World {
    pub fn new(map: FinishedMap) -> Self {
        Self {
            map: Arc::new(map),
            searches: Default::default(),
            people: BTreeMap::new(),
            roster: None,
            broadcasts: Vec::new(),
            directed: Vec::new(),
            next_marker_ms: 0,
            next_recovery_ms: 0,
        }
    }
    pub fn join(&mut self, id: &str, replace: Option<&str>, profile: &Value, options: &Value, _now_ms: u64) -> bool {
        if id.is_empty() || id.len() > SESSION_ID_BYTES {
            return false;
        }
        if self.people.len() >= MAX_PEOPLE && !replace.is_some_and(|id| self.people.contains_key(id)) {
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
        let Some(person) = Person::new(profile, at) else { return false };
        if let Some(id) = replace {
            self.remove(id);
        }
        self.people.insert(id.into(), person);
        self.roster = None;
        true
    }
    fn spawn(&self, preferred: Option<Position>, occupied: &[Position]) -> Option<Position> {
        let rules = self.map.rules(false, false);
        let available = |p: Position| {
            (p.x as f32).is_finite()
                && (p.z as f32).is_finite()
                && rules.is_walkable(p)
                && occupied.iter().all(|o| hypot(o.x - p.x, o.z - p.z) >= MIN_SPAWN_SEPARATION_M)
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
        self.depart(id);
        if self.people.remove(id).is_some() {
            self.roster = None;
            self.broadcast(event("ghost-mode-status", json!({"sessionId":id,"enabled":false})));
        }
        self.directed.retain(|(recipient, _)| recipient != id);
    }
    pub fn drop_input(&mut self, id: &str) {
        self.depart(id);
        if let Some(p) = self.people.get_mut(id) {
            p.input = None;
            p.connected = false;
        }
    }
    pub fn away(&mut self, id: &str) {
        self.drop_input(id);
        if let Some(p) = self.people.get_mut(id) {
            p.presence = "away";
        }
    }
    pub fn restore(&mut self, id: &str, profile: &Value) -> bool {
        let Some(p) = self.people.get_mut(id) else { return false };
        let mut next = (*p.profile).clone();
        if next.apply(profile).is_none() {
            return false;
        }
        // A return can replace its line before the actor observes a drop.
        // Fence pending work and visits on that path too.
        self.depart(id);
        self.directed.retain(|(recipient, _)| recipient != id);
        let p = self.people.get_mut(id).unwrap();
        p.profile = Arc::new(next);
        p.input = None;
        p.connected = true;
        p.presence = "online";
        p.ghost = false;
        p.last_jump_ms = None;
        p.last_hint_ms = None;
        self.free_near(id);
        self.broadcast(event("ghost-mode-status", json!({"sessionId":id,"enabled":false})));
        true
    }
    pub fn expire_status(&mut self, unix_ms: u64) {
        let mut expired = Vec::new();
        for (id, p) in &mut self.people {
            let deadline = p.profile.custom_status_expires_at_ms;
            if deadline == 0.0 || deadline > unix_ms as f64 {
                continue;
            }
            let profile = Arc::make_mut(&mut p.profile);
            profile.custom_status_text.clear();
            profile.custom_status_emoji.clear();
            profile.custom_status_expires_at_ms = 0.;
            expired.push(event("user-status", json!({"sessionId":id,"status":profile.status,"customStatus":null})));
        }
        for frame in expired {
            self.broadcast(frame);
        }
    }
    pub fn set_role(&mut self, id: &str, role: &str) {
        if let Some(p) = self.people.get_mut(id) {
            Arc::make_mut(&mut p.profile).is_maintainer = role == "maintainer";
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
            return vec![Notice::Zone(current.map(|z| z.id.clone())).frame(&self.map)];
        }
        if name == "return-to-desk" {
            // Validated desk requests use the reference admission budget. Desks stay deferred.
            let _ = p.teleport_limiter.admit(now_ms);
            return vec![];
        }
        match name {
            "input" if p.available() && crate::protocol::valid_event(name, payload, true) => {
                let (x, z) = (payload["x"].as_f64().unwrap(), payload["z"].as_f64().unwrap());
                if x != 0. || z != 0. {
                    self.stop_travel(id, true);
                }
                let p = self.people.get_mut(id).unwrap();
                p.input = Some(Input {
                    intent: Intent { x, z, facing_yaw: payload.get("facingYaw").and_then(Value::as_f64).filter(|v| v.is_finite()) },
                    sprint: payload["sprint"] == true,
                    at_ms: now_ms,
                });
                if let Some(seq) = payload.get("moveSeq").and_then(Value::as_u64).filter(|v| *v > 0 && *v <= u32::MAX as u64) {
                    p.last_move_seq = seq as u32;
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
                if enabled {
                    self.stop_travel(id, true);
                } else {
                    self.free_near(id);
                }
                self.broadcast(event("ghost-mode-status", json!({"sessionId":id,"enabled":enabled})));
            }
            "auto-move" | "auto-move-to-player" | "auto-move-to-restroom" | "auto-move-cancel" | "follow-player" | "follow-stop" | "follow-cancel" => {
                if crate::protocol::valid_event(name, payload, true) {
                    self.travel_event(id, name, payload, now_ms);
                } else if name.starts_with("auto-move") {
                    return vec![event("auto-move-status", json!({"status":"unreachable"}))];
                }
            }
            _ => {}
        }
        vec![]
    }
    pub fn tick(&mut self, now_ms: u64) {
        self.recover_blocked(now_ms);
        self.advance_travel(now_ms);
        for (id, person) in &mut self.people {
            if !person.online() {
                continue;
            }
            if let Some(input) = person.input {
                let intent = if now_ms.saturating_sub(input.at_ms) > INPUT_TIMEOUT_MS { Intent::default() } else { input.intent };
                let rules = self.map.rules(person.ghost, input.sprint);
                let (next, blocked) = move_player_with_collision(person.position, intent, TICK_INTERVAL_MS as f64 / 1000.0, &rules);
                if !person.ghost
                    && (blocked || !self.map.ghost_is_subset)
                    && (intent.x != 0.0 || intent.z != 0.0)
                    && person.last_hint_ms.is_none_or(|at| now_ms.saturating_sub(at) >= GHOST_HINT_COOLDOWN_MS)
                {
                    let free = move_player(person.position, intent, TICK_INTERVAL_MS as f64 / 1000.0, &self.map.rules(true, input.sprint));
                    if hypot(free.x - next.x, free.z - next.z) > BLOCKED_DISTANCE_M {
                        person.last_hint_ms = Some(now_ms);
                        self.directed.push((id.clone(), Notice::GhostHint));
                    }
                }
                let rotation = facing(intent, false, false, person.rotation);
                person.position = next;
                person.rotation = rotation;
            }
            let next_zone = zone_at(person.position, &self.map.zones, person.zone_id.as_deref()).map(|z| z.id.as_str());
            if next_zone != person.zone_id.as_deref() {
                person.zone_id = next_zone.map(str::to_owned);
                self.directed.push((id.clone(), Notice::Zone(person.zone_id.clone())));
            }
            if now_ms >= self.next_marker_ms {
                person.marker = Pose::new(person.position, person.rotation);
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
    pub fn take_broadcasts(&mut self) -> Vec<Value> {
        std::mem::take(&mut self.broadcasts)
    }
    pub fn standing(&self) -> Value {
        let mut names = BTreeMap::new();
        let mut people = Vec::new();
        for person in self.people.values().filter(|p| p.online()) {
            let username = person.profile.username.as_str();
            names.insert(username, person.profile.display_name.as_str());
            if !person.ghost {
                people.push(json!({"username":username,"x":person.position.x,"z":person.position.z}));
            }
        }
        let mut names: Vec<_> = names.values().copied().collect();
        names.sort_unstable();
        json!({"names":names,"people":people})
    }
}
