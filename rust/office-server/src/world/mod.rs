mod conversations;
pub mod events;
mod meet;
mod proximity;
mod voice;
pub use proximity::{PAIR_CHECKS, POSSIBLE_PAIRS};
pub use voice::{VoiceGrant, VoiceJob};
mod fields;
mod finished;
mod following;
mod journeys;
pub mod limits;
mod notices;
mod person;
mod private_access;
mod private_rooms;
mod progress;
mod projection;
mod recovery;
mod searches;
mod seating;
mod simulation;
mod spawn;
#[cfg(test)]
mod tests;
mod travel;
mod vehicles;
mod way_checks;
use crate::protocol::{MAX_PEOPLE, SESSION_ID_BYTES};
pub use finished::FinishedMap;
use notices::Notice;
use office_rules::Position;
use person::{Person, Pose};
pub use projection::{Projection, Snapshot};
use serde_json::{Value, json};
use std::collections::BTreeMap;
use std::sync::Arc;

pub const TICK_INTERVAL_MS: u64 = 50;
const INPUT_TIMEOUT_MS: u64 = 450;
pub struct World {
    pub map: Arc<FinishedMap>,
    access: private_access::Access,
    searches: searches::Searches,
    talk: conversations::Conversations,
    meets: meet::MeetState,
    vehicles: vehicles::Vehicles,
    seats: seating::SeatIndex,
    ways: way_checks::WayChecks,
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
            access: private_access::Access::new(&map),
            vehicles: vehicles::Vehicles::new(&map),
            seats: seating::SeatIndex::new(&map),
            ways: Default::default(),
            map: Arc::new(map),
            searches: Default::default(),
            talk: Default::default(),
            meets: Default::default(),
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
        let grid = self.vehicles.arrival(&self.map, replace.and_then(|old| self.people.get(old)));
        let Some(person) = self.spawn_person(id, profile, preferred, &occupied, grid.as_deref()) else { return false };
        if let Some(id) = replace {
            self.remove(id);
        }
        self.people.insert(id.into(), person);
        self.roster = None;
        true
    }
    pub fn remove(&mut self, id: &str) {
        self.private_remove(id, false);
        self.forget_talk(id);
        self.depart(id);
        if let Some(p) = self.people.remove(id) {
            self.vehicles.release(&self.map, &p.mount);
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
        self.meet_depart(id);
        self.private_remove(id, true);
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
        // Like restoreOfficeSession, a return resumes the same avatar,
        // including its seat or vehicle. A takeover gets a fresh Person.
        let Some(p) = self.people.get_mut(id) else { return false };
        p.profile = Arc::new(next);
        p.input = None;
        p.connected = true;
        p.presence = "online";
        p.ghost = false;
        p.last_jump_ms = None;
        p.last_hint_ms = None;
        self.access.overlay_dirty = true;
        self.refresh_private_overlays();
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
    fn broadcast(&mut self, frame: Value) {
        // The owner drains after each command. If misused, drop the newest transient signal.
        if self.broadcasts.len() < 1024 {
            self.broadcasts.push(frame);
        }
    }
    pub fn take_broadcasts(&mut self) -> Vec<Value> {
        std::mem::take(&mut self.broadcasts)
    }
}
