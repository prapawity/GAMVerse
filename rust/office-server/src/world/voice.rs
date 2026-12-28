//! Only the actor can decide membership. Workers receive room names and
//! identities, never mutable access to the live world or its session table.
use super::{World, conversations::Conversation, proximity::new_key};
use std::collections::{BTreeMap, BTreeSet};

const RETRY_INTERVAL_MS: u64 = 5_000;
#[derive(Clone, Debug, PartialEq)]
pub struct VoiceGrant {
    pub username: String,
    pub identity: String,
    pub kind: String,
    pub target_id: String,
    pub conversation_id: String,
    pub room_incarnation_id: String,
    pub generation: u64,
    pub room_name: String,
    pub available: bool,
    pub members: Vec<(String, String)>,
}
#[derive(Debug, PartialEq)]
pub enum VoiceJob {
    Remove { room: String, identities: Vec<String> },
    SpotlightRemove { room: String, identities: Vec<String>, reply: Option<(String, uuid::Uuid)> },
    Delete { zone: String, room: String },
}
pub(super) struct Epoch {
    pub generation: u64,
    pub room: String,
    previous: Option<String>,
    failed_ms: Option<u64>,
}
impl Epoch {
    pub fn ready(&self) -> bool {
        self.previous.is_none()
    }
}
#[derive(Default)]
pub(super) struct Epochs {
    pub listening: BTreeMap<String, String>,
    entries: BTreeMap<String, Epoch>,
    pub jobs: Vec<VoiceJob>,
}
fn name(office: &str) -> String {
    format!("office-{office}-zone-{}", new_key())
}
impl Epochs {
    pub fn get(&mut self, office: &str, zone: &str) -> &mut Epoch {
        self.entries.entry(zone.into()).or_insert_with(|| Epoch { generation: 0, room: name(office), previous: None, failed_ms: None })
    }
}
impl World {
    pub fn voice_grant(&self, id: &str) -> Option<VoiceGrant> {
        let person = self.target(id)?;
        let (g, member) = self.talk.groups.iter().find_map(|g| g.members.iter().find(|m| m.session_id == id).map(|m| (g, m)))?;
        if g.kind != "proximity" && !self.may_hear(id, &g.media_target.id) {
            return None;
        }
        Some(VoiceGrant {
            username: person.profile.username.clone(),
            identity: member.media_identity.clone(),
            kind: g.kind.into(),
            target_id: g.media_target.id.clone(),
            conversation_id: g.id.clone(),
            room_incarnation_id: self.talk.incarnation.clone(),
            generation: g.media_target.generation,
            room_name: g.room.clone(),
            available: g.media_target.available.unwrap_or(true),
            members: g.members.iter().map(|m| (m.username.clone(), m.media_identity.clone())).collect(),
        })
    }
    pub fn audiences(&self) -> BTreeMap<String, Vec<String>> {
        let mut result: BTreeMap<_, _> = self
            .talk
            .groups
            .iter()
            .filter(|g| g.media_target.available != Some(false))
            .map(|g| (g.room.clone(), g.members.iter().map(|m| m.media_identity.clone()).collect()))
            .collect();
        let spotlight: Vec<_> = self.talk.listeners.iter().filter(|(id, _)| self.people.contains_key(*id)).map(|(_, l)| l.identity.clone()).collect();
        if !spotlight.is_empty() {
            result.insert(self.spotlight_room(), spotlight);
        }
        result
    }
    pub(super) fn spotlight_room(&self) -> String {
        format!("office-{}-spotlight-{}", self.talk.office, self.spotlight.image.epoch)
    }
    pub(super) fn end_spotlight_listener(&mut self, id: &str) {
        if let Some(identity) = self.talk.epochs.listening.remove(id) {
            self.talk.epochs.jobs.push(VoiceJob::Remove { room: self.spotlight_room(), identities: vec![identity] });
        }
    }
    pub(super) fn evict_departures(&mut self, next: &[Conversation]) {
        let allowed: BTreeSet<_> = next.iter().flat_map(|g| g.members.iter().map(|m| (&g.room, &m.media_identity))).collect();
        for g in &self.talk.groups {
            let identities: Vec<_> = g.members.iter().filter(|m| !allowed.contains(&(&g.room, &m.media_identity))).map(|m| m.media_identity.clone()).collect();
            if !identities.is_empty() {
                self.talk.epochs.jobs.push(VoiceJob::Remove { room: g.room.clone(), identities });
            }
        }
    }
    pub(super) fn voice_state(&self, zone: &str) -> &'static str {
        match self.talk.epochs.entries.get(zone) {
            Some(e) if e.failed_ms.is_some() => "unavailable",
            Some(e) if !e.ready() => "rotating",
            _ => "ready",
        }
    }
    pub(super) fn map_voice_changed(&mut self, zone: &str) {
        // A removed zone with no media history has no room to retire.
        if self.access.zones.contains_key(zone) || self.talk.epochs.entries.contains_key(zone) {
            self.rotate_voice(zone);
        }
    }
    pub(super) fn rotate_voice(&mut self, zone: &str) {
        let e = self.talk.epochs.get(&self.talk.office, zone);
        e.generation += 1;
        let room = std::mem::replace(&mut e.room, name(&self.talk.office));
        if e.previous.is_none() {
            e.previous = Some(room.clone());
            self.talk.epochs.jobs.push(VoiceJob::Delete { zone: zone.into(), room });
        }
        self.voice_changed(zone);
    }
    pub(super) fn retry_voice(&mut self, zone: &str, now: u64) -> bool {
        let Some(e) = self.talk.epochs.entries.get_mut(zone) else { return false };
        let Some(room) = e.previous.clone() else { return false };
        if e.failed_ms.is_none_or(|at| now.saturating_sub(at) < RETRY_INTERVAL_MS) {
            return false;
        }
        e.failed_ms = None;
        self.talk.epochs.jobs.push(VoiceJob::Delete { zone: zone.into(), room });
        self.voice_changed(zone);
        true
    }
    pub fn voice_deleted(&mut self, zone: &str, room: &str, ok: bool, now: u64) {
        let Some(e) = self.talk.epochs.entries.get_mut(zone) else { return };
        if e.previous.as_deref() != Some(room) || e.failed_ms.is_some() {
            return;
        }
        if ok && !self.access.zones.contains_key(zone) {
            self.talk.epochs.entries.remove(zone);
            return;
        }
        if ok {
            e.previous = None;
        } else {
            e.failed_ms = Some(now);
        }
        self.voice_changed(zone);
        self.refresh_voice(now);
    }
    pub fn voice_jobs(&mut self) -> Vec<VoiceJob> {
        std::mem::take(&mut self.talk.epochs.jobs)
    }
    pub fn close_voice(&mut self) -> Vec<VoiceJob> {
        self.close_spotlight();
        let spotlight_room = self.spotlight_room();
        let mut jobs = self.voice_jobs();
        jobs.extend(
            self.talk.epochs.entries.iter().map(|(zone, e)| VoiceJob::Delete { zone: zone.clone(), room: e.previous.as_ref().unwrap_or(&e.room).clone() }),
        );
        jobs.extend(self.audiences().into_iter().filter(|(room, _)| room != &spotlight_room).map(|(room, identities)| VoiceJob::Remove { room, identities }));
        jobs
    }
}

impl World {
    pub fn has_desks(&self) -> bool {
        self.map.zone_metadata.values().any(|(k, _)| k == "private")
    }
    pub fn is_desk(&self, id: &str) -> bool {
        self.map.zone_metadata.get(id).is_some_and(|(k, _)| k == "private")
    }
}
