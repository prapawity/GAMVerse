mod assignment;
mod availability;
pub use availability::{Availability, CustomStatus};
mod signals;
mod spotlight;
pub use signals::preset_character;
pub use spotlight::Check as SpotlightCheck;
pub mod chat;
mod conversations;
mod desk;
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
mod map_change;
pub use map_change::{MapOccupants, PreparedMap};
pub mod limits;
mod notices;
mod open;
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
    world_version: u8,
    spotlight: spotlight::Spotlight,
    retired_maps: Vec<PreparedMap>,
    access: private_access::Access,
    searches: searches::Searches,
    talk: conversations::Conversations,
    meets: meet::MeetState,
    vehicles: vehicles::Vehicles,
    seats: seating::SeatIndex,
    ways: way_checks::WayChecks,
    people: BTreeMap<String, Person>,
    roster: Option<Arc<[String]>>,
    broadcasts: Vec<notices::Broadcast>,
    directed: Vec<(String, Notice)>,
    next_marker_ms: u64,
    next_recovery_ms: u64,
}
fn event(name: &str, payload: Value) -> Value {
    json!({"type":"event","event":name,"payload":payload})
}
impl World {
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
        self.spotlight_depart(id, "leave");
        self.private_remove(id, false);
        self.forget_talk(id);
        self.depart(id);
        if let Some(p) = self.people.remove(id) {
            self.vehicles.release(&self.map, &p.mount);
            self.roster = None;
            self.queue_broadcast(notices::Broadcast::Ghost { id: id.into(), enabled: false });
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
        self.spotlight_depart(id, "drop");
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
        self.queue_broadcast(notices::Broadcast::Ghost { id: id.into(), enabled: false });
        true
    }
    pub fn set_role(&mut self, id: &str, role: &str) {
        if let Some(p) = self.people.get_mut(id) {
            Arc::make_mut(&mut p.profile).is_maintainer = role == "maintainer";
        }
    }
    pub fn position(&self, id: &str) -> Option<(f64, f64)> {
        self.people.get(id).map(|p| (p.position.x, p.position.z))
    }
}
