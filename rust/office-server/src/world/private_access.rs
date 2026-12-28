//! In-memory access rules mirrored from privateZoneAccess.ts. Database checks
//! are completed by the room before an authorized command reaches this module.
use super::{FinishedMap, Person};
use office_rules::{collision::Blocker, zones::VoiceZone};
use serde::Serialize;
use std::collections::{BTreeMap, BTreeSet, VecDeque};

pub(super) const ADMISSION_TTL_MS: u64 = 600_000;
const KNOCK_TTL_MS: u64 = 30_000;
const MAX_PENDING_KNOCKS: usize = 4;
const MAX_TERMINAL_KNOCKS: usize = 256;
pub(super) const UNAVAILABLE: &str = "This room is unavailable.";
const DENIED: &str = "You cannot manage access to this room.";
const STALE: &str = "Room access changed. Refresh and try again.";
const GONE: &str = "This knock is no longer available.";

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct Knock {
    pub id: String,
    pub session_id: String,
    pub username: String,
    pub display_name: String,
    pub created_at_ms: u64,
    pub expires_at_ms: u64,
    pub state: &'static str,
    #[serde(skip)]
    pub zone: String,
}
#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct Admission {
    pub session_id: String,
    pub username: String,
    pub display_name: String,
    pub expires_at_ms: Option<u64>,
    #[serde(skip)]
    pub lease: Option<String>,
    #[serde(skip)]
    order: u64,
}
pub(super) struct Zone {
    pub geometry: VoiceZone,
    pub meeting: bool,
    pub owner: Option<String>,
    pub locked: bool,
    pub reason: Option<String>,
    pub revision: u64,
    pub admissions: BTreeMap<String, Admission>,
    members: BTreeSet<String>,
    next_admission: u64,
    retain_until: Option<u64>,
}
impl Zone {
    pub fn can_enter(&self, id: &str, p: &Person, now: u64) -> bool {
        p.online()
            && (!self.locked
                || (!self.meeting && self.owner.as_deref() == Some(p.profile.username.as_str()))
                || self.admissions.get(id).is_some_and(|a| a.username == p.profile.username && a.expires_at_ms.is_none_or(|t| t > now)))
    }
    pub fn may_hear(&self, id: &str, p: &Person, now: u64) -> bool {
        p.zone_id.as_deref() == Some(self.geometry.id.as_str()) && self.can_enter(id, p, now)
    }
    pub fn moderator(&self, id: &str, p: &Person, now: u64) -> bool {
        self.may_hear(id, p, now) && (self.meeting || self.owner.as_deref() == Some(p.profile.username.as_str()))
    }
    pub fn blocker(&self) -> Blocker {
        Blocker { x: self.geometry.x, z: self.geometry.z, width: self.geometry.width, depth: self.geometry.depth, ..Blocker::default() }
    }
    fn unlock(&mut self) {
        self.locked = false;
        self.reason = None;
        self.retain_until = None;
        self.admissions.clear();
        self.revision = self.revision.saturating_add(1);
    }
}
#[derive(Default)]
pub(super) struct Access {
    pub fenced: BTreeSet<String>,
    pub generations: BTreeMap<String, u64>,
    pub next_fence: u64,
    pub overlay_dirty: bool,
    pub now_ms: u64,
    pub watches: BTreeMap<String, (String, u64)>,
    pub last_reads: BTreeMap<String, u64>,
    pub last_actions: BTreeMap<String, u64>,
    pub results: VecDeque<(String, ResultNotice)>,
    pub office: String,
    pub incarnation: String,
    pub zones: BTreeMap<String, Zone>,
    pub knocks: VecDeque<Knock>,
    pub published_locks: Vec<String>,
}
#[derive(Clone)]
pub(super) enum Action {
    Lock(Option<String>),
    Unlock,
    Knock(String),
    Cancel,
    Admit(String),
    Decline(String),
    Revoke(String),
    Retry,
}
impl Access {
    /// Transfer the live lock and admissions into the prepared zone table.
    /// The unused table remains in `next` for disposal away from the actor.
    pub(super) fn map_changed(&mut self, next: &mut Self) -> Vec<String> {
        let mut changed = Vec::new();
        for (id, incoming) in &mut next.zones {
            let Some(mut current) = self.zones.remove(id) else { continue };
            let owner_changed = current.owner != incoming.owner || current.meeting != incoming.meeting;
            let moved = current.geometry.x != incoming.geometry.x
                || current.geometry.z != incoming.geometry.z
                || current.geometry.width != incoming.geometry.width
                || current.geometry.depth != incoming.geometry.depth;
            if owner_changed || moved {
                if owner_changed {
                    current.admissions.clear();
                }
                current.revision = current.revision.saturating_add(1);
                changed.push(id.clone());
            }
            current.geometry = incoming.geometry.clone();
            current.owner.clone_from(&incoming.owner);
            current.meeting = incoming.meeting;
            *incoming = current;
        }
        changed.extend(self.zones.keys().cloned());
        for knock in &mut self.knocks {
            if knock.state == "pending" && changed.contains(&knock.zone) {
                knock.state = "unavailable";
            }
        }
        std::mem::swap(&mut self.zones, &mut next.zones);
        self.watches.retain(|_, (zone, _)| self.zones.contains_key(zone));
        self.generations.retain(|zone, _| self.zones.contains_key(zone));
        self.overlay_dirty = true;
        changed
    }
    pub fn new(map: &FinishedMap) -> Self {
        let mut access = Self::default();
        for geometry in &map.zones {
            let meeting = map.zone_metadata.get(&geometry.id).is_some_and(|(kind, _)| kind == "meeting");
            access.zones.insert(
                geometry.id.clone(),
                Zone {
                    geometry: geometry.clone(),
                    meeting,
                    owner: map.zone_owners.get(&geometry.id).cloned().flatten(),
                    locked: false,
                    reason: None,
                    revision: 0,
                    admissions: BTreeMap::new(),
                    members: BTreeSet::new(),
                    next_admission: 0,
                    retain_until: None,
                },
            );
        }
        access
    }
    pub fn can_knock(&self, id: &str, zone: &str, people: &BTreeMap<String, Person>, now: u64) -> bool {
        let Some(z) = self.zones.get(zone) else { return false };
        people.get(id).is_some_and(|p| p.online() && z.locked && !z.can_enter(id, p, now)) && people.iter().any(|(id, p)| z.moderator(id, p, now))
    }
    pub fn own_knock(&self, id: &str, zone: &str) -> Option<&Knock> {
        self.knocks.iter().rev().find(|k| k.session_id == id && k.zone == zone)
    }
    pub fn reconcile(&mut self, people: &BTreeMap<String, Person>, now: u64) {
        self.now_ms = now;
        // Resolve each person once. Empty rooms do no per-person work, and
        // unchanged membership reuses its owned identifiers.
        let mut physical: BTreeMap<&str, Vec<(&String, &Person)>> = BTreeMap::new();
        for (id, p) in people {
            if p.online()
                && let Some(zone) = p.zone_id.as_deref()
            {
                physical.entry(zone).or_default().push((id, p));
            }
        }
        for (id, z) in &mut self.zones {
            let occupants = physical.get(id.as_str()).map(Vec::as_slice).unwrap_or(&[]);
            let expired: Vec<_> = z.admissions.iter().filter(|(_, a)| a.expires_at_ms.is_some_and(|t| t <= now)).map(|(id, _)| id.clone()).collect();
            if !expired.is_empty() {
                self.overlay_dirty = true;
                z.revision = z.revision.saturating_add(1);
            }
            for session in expired {
                z.admissions.remove(&session);
                for k in &mut self.knocks {
                    if k.zone == *id && k.session_id == session && k.state == "admitted" {
                        k.state = "expired";
                    }
                }
            }
            let admitted = occupants.iter().filter(|(session, p)| z.can_enter(session, p, now));
            if admitted.clone().count() != z.members.len() || admitted.clone().any(|(session, _)| !z.members.contains(*session)) {
                z.members = admitted.map(|(session, _)| (*session).clone()).collect();
                z.revision = z.revision.saturating_add(1);
            }
            if z.retain_until.is_some_and(|t| t <= now) {
                z.retain_until = None;
            }
            if z.locked && occupants.is_empty() && z.retain_until.is_none() {
                self.overlay_dirty = true;
                z.unlock();
                for k in &mut self.knocks {
                    if k.zone == *id && k.state == "pending" {
                        k.state = "unavailable";
                    }
                }
            }
            if z.locked
                && !occupants.iter().any(|(session, p)| z.moderator(session, p, now))
                && self.knocks.iter().any(|k| k.zone == *id && k.state == "pending")
            {
                for k in &mut self.knocks {
                    if k.zone == *id && k.state == "pending" {
                        k.state = "unavailable";
                    }
                }
                z.revision = z.revision.saturating_add(1);
            }
        }
        for k in &mut self.knocks {
            if k.state == "pending" && k.expires_at_ms <= now {
                k.state = "expired";
                if let Some(z) = self.zones.get_mut(&k.zone) {
                    z.revision = z.revision.saturating_add(1);
                }
            }
        }
        self.prune();
    }
    fn prune(&mut self) {
        let mut extra = self.knocks.iter().filter(|k| k.state != "pending").count().saturating_sub(MAX_TERMINAL_KNOCKS);
        self.knocks.retain(|k| {
            if extra > 0 && k.state != "pending" {
                extra -= 1;
                false
            } else {
                true
            }
        });
    }
    pub fn remove(&mut self, session: &str, retain: bool) {
        for (id, z) in &mut self.zones {
            if !retain && z.admissions.remove(session).is_some() {
                self.overlay_dirty = true;
                z.revision = z.revision.saturating_add(1);
            }
            for k in &mut self.knocks {
                if k.zone == *id && k.session_id == session && k.state == "pending" {
                    k.state = "unavailable";
                    z.revision = z.revision.saturating_add(1);
                }
            }
        }
    }
    pub fn owner(&mut self, zone: &str, owner: Option<&str>) -> bool {
        let Some(z) = self.zones.get_mut(zone) else { return false };
        if z.owner.as_deref() == owner {
            return false;
        }
        self.overlay_dirty = true;
        z.owner = owner.map(str::to_owned);
        z.admissions.clear();
        z.revision = z.revision.saturating_add(1);
        for k in &mut self.knocks {
            if k.zone == zone && k.state == "pending" {
                k.state = "unavailable";
            }
        }
        true
    }
    pub fn meeting(&mut self, zone: &str, sessions: &[String], people: &BTreeMap<String, Person>, now: u64) -> Result<(), &'static str> {
        let z = self.zones.get_mut(zone).ok_or(UNAVAILABLE)?;
        if !z.meeting || z.locked || sessions.len() != 2 || people.values().any(|p| p.online() && p.zone_id.as_deref() == Some(zone)) {
            return Err(UNAVAILABLE);
        }
        let mut admissions = BTreeMap::new();
        for id in sessions {
            let p = people.get(id).filter(|p| p.online()).ok_or(UNAVAILABLE)?;
            admissions.insert(
                id.clone(),
                Admission {
                    session_id: id.clone(),
                    username: p.profile.username.clone(),
                    display_name: p.name().into(),
                    expires_at_ms: None,
                    lease: None,
                    order: 0,
                },
            );
        }
        self.overlay_dirty = true;
        z.locked = true;
        z.retain_until = Some(now.saturating_add(ADMISSION_TTL_MS));
        z.admissions = admissions;
        z.revision = z.revision.saturating_add(1);
        Ok(())
    }
    pub fn apply(&mut self, id: &str, zone: &str, revision: u64, action: Action, people: &BTreeMap<String, Person>, now: u64) -> Result<(), &'static str> {
        let z = self.zones.get(zone).ok_or(UNAVAILABLE)?;
        if z.revision != revision {
            return Err(STALE);
        }
        match &action {
            Action::Knock(_) => {
                if !self.can_knock(id, zone, people, now) {
                    return Err("Knocking is unavailable for this room.");
                }
                if self.knocks.iter().any(|k| k.session_id == id && k.state == "pending")
                    || self.knocks.iter().filter(|k| k.zone == zone && k.state == "pending").count() >= MAX_PENDING_KNOCKS
                {
                    return Err("A knock is already pending or the room request queue is full.");
                }
            }
            Action::Cancel => {
                if self.own_knock(id, zone).is_none_or(|k| k.state != "pending") {
                    return Err(GONE);
                }
            }
            _ => {
                if !people.get(id).is_some_and(|p| z.moderator(id, p, now)) {
                    return Err(DENIED);
                }
            }
        }
        let z = self.zones.get_mut(zone).ok_or(UNAVAILABLE)?;
        self.overlay_dirty = true;
        match action {
            Action::Lock(reason) => {
                if z.locked {
                    return Ok(());
                }
                z.locked = true;
                z.reason = reason;
                for (id, p) in people.iter().filter(|(_, p)| p.online() && p.zone_id.as_deref() == Some(zone)) {
                    z.admissions.insert(
                        id.clone(),
                        Admission {
                            session_id: id.clone(),
                            username: p.profile.username.clone(),
                            display_name: p.name().into(),
                            expires_at_ms: None,
                            lease: None,
                            order: 0,
                        },
                    );
                }
            }
            Action::Unlock => {
                z.unlock();
                for k in &mut self.knocks {
                    if k.zone == zone && k.state == "pending" {
                        k.state = "unavailable";
                    }
                }
                return Ok(());
            }
            Action::Knock(request) => {
                let p = people.get(id).ok_or(DENIED)?;
                self.knocks.push_back(Knock {
                    id: request,
                    session_id: id.into(),
                    username: p.profile.username.clone(),
                    display_name: p.name().into(),
                    zone: zone.into(),
                    created_at_ms: now,
                    expires_at_ms: now.saturating_add(KNOCK_TTL_MS),
                    state: "pending",
                });
            }
            Action::Cancel => {
                let k = self.knocks.iter_mut().rev().find(|k| k.session_id == id && k.zone == zone).ok_or(GONE)?;
                k.state = "cancelled";
            }
            Action::Admit(ref request) | Action::Decline(ref request) => {
                let k = self.knocks.iter_mut().find(|k| k.id == *request && k.zone == zone && k.state == "pending" && k.expires_at_ms > now).ok_or(GONE)?;
                let p = people.get(&k.session_id).filter(|p| p.online() && p.profile.username == k.username).ok_or(GONE)?;
                if matches!(action, Action::Admit(_)) {
                    k.state = "admitted";
                    let order = z.admissions.get(&k.session_id).map_or(z.next_admission, |a| a.order);
                    z.next_admission = z.next_admission.saturating_add(1);
                    z.admissions.insert(
                        k.session_id.clone(),
                        Admission {
                            session_id: k.session_id.clone(),
                            username: p.profile.username.clone(),
                            display_name: p.name().into(),
                            expires_at_ms: Some(now.saturating_add(ADMISSION_TTL_MS)),
                            lease: Some(k.id.clone()),
                            order,
                        },
                    );
                } else {
                    k.state = "declined";
                }
            }
            Action::Revoke(target) => {
                if !z.admissions.get(&target).is_some_and(|a| a.expires_at_ms.is_some() && z.owner.as_deref() != Some(a.username.as_str())) {
                    return Err(DENIED);
                }
                z.admissions.remove(&target);
                for k in &mut self.knocks {
                    if k.zone == zone && k.session_id == target && k.state == "admitted" {
                        k.state = "revoked";
                    }
                }
            }
            Action::Retry => return Err("Room audio retry is not ready. Try again shortly."),
        }
        z.revision = z.revision.saturating_add(1);
        self.prune();
        Ok(())
    }
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct Capabilities {
    lock: bool,
    unlock: bool,
    knock: bool,
    cancel_knock: bool,
    admit: bool,
    revoke: bool,
    retry_media: bool,
}
#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct Snapshot {
    office_id: String,
    room_incarnation_id: String,
    zone_id: String,
    revision: u64,
    locked: bool,
    lock_reason: Option<String>,
    transport_state: &'static str,
    access: &'static str,
    lease_expires_at_ms: Option<u64>,
    capabilities: Capabilities,
    own_knock: Option<Knock>,
    pending_knocks: Vec<Knock>,
    revocable_guests: Vec<Admission>,
}
#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct ResultNotice {
    pub request_id: String,
    pub ok: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<&'static str>,
}
impl Access {
    pub fn snapshot(&self, id: &str, zone: &str, people: &BTreeMap<String, Person>, now: u64, state: &'static str) -> Option<Snapshot> {
        let z = self.zones.get(zone)?;
        let moderator = people.get(id).is_some_and(|p| z.moderator(id, p, now));
        let own = self.own_knock(id, zone);
        Some(Snapshot {
            office_id: self.office.clone(),
            room_incarnation_id: self.incarnation.clone(),
            zone_id: zone.into(),
            revision: z.revision,
            locked: z.locked,
            lock_reason: z.reason.clone(),
            transport_state: state,
            access: if !z.locked {
                "open"
            } else if people.get(id).is_some_and(|p| z.can_enter(id, p, now)) {
                "admitted"
            } else {
                "blocked"
            },
            lease_expires_at_ms: z.admissions.get(id).and_then(|a| a.expires_at_ms),
            capabilities: Capabilities {
                lock: moderator && !z.locked,
                unlock: moderator && z.locked,
                knock: self.can_knock(id, zone, people, now),
                cancel_knock: own.is_some_and(|k| k.state == "pending"),
                admit: moderator && z.locked,
                revoke: moderator && z.locked,
                retry_media: moderator && state == "unavailable",
            },
            own_knock: own.cloned(),
            pending_knocks: if moderator { self.knocks.iter().filter(|k| k.zone == zone && k.state == "pending").cloned().collect() } else { vec![] },
            revocable_guests: if moderator {
                let mut guests: Vec<_> = z.admissions.values().filter(|a| a.expires_at_ms.is_some()).cloned().collect();
                guests.sort_by_key(|a| a.order);
                guests
            } else {
                vec![]
            },
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use office_rules::Position;
    use serde_json::{Value, json};
    fn person(id: &str, zone: Option<&str>) -> Person {
        let mut person = Person::new(&json!({"username":id,"nickname":id}), Position { x: 0., z: 0. }).expect("fixture");
        person.zone_id = zone.map(str::to_owned);
        person
    }
    #[test]
    fn typescript_private_access_corpus_matches_every_snapshot_and_refusal() {
        let corpus: Value = serde_json::from_str(include_str!("../../tests/private-access.json")).expect("corpus");
        let mut map = FinishedMap::parse(&serde_json::from_str(include_str!("../../tests/finished-map.json")).expect("map")).expect("map");
        map.zones = corpus["zones"]
            .as_array()
            .expect("zones")
            .iter()
            .map(|z| VoiceZone {
                id: z["id"].as_str().expect("id").into(),
                x: z["x"].as_f64().expect("x"),
                z: z["z"].as_f64().expect("z"),
                width: z["width"].as_f64().expect("width"),
                depth: z["depth"].as_f64().expect("depth"),
            })
            .collect();
        for z in corpus["zones"].as_array().expect("zones") {
            map.zone_metadata
                .insert(z["id"].as_str().expect("id").into(), (z["kind"].as_str().expect("kind").into(), z["name"].as_str().expect("name").into()));
            map.zone_owners.insert(z["id"].as_str().expect("id").into(), z["ownerUsername"].as_str().map(str::to_owned));
        }
        let mut access = Access::new(&map);
        access.office = "office".into();
        access.incarnation = "incarnation".into();
        let mut people = BTreeMap::new();
        for (index, step) in corpus["steps"].as_array().expect("steps").iter().enumerate() {
            let now = step["now"].as_u64().expect("clock");
            let input = &step["input"];
            let id = input["id"].as_str().unwrap_or("");
            let zone = input["zone"].as_str().unwrap_or("");
            let mut error = None;
            match input["kind"].as_str().expect("kind") {
                "person" => {
                    people.insert(id.into(), person(id, input["zone"].as_str()));
                    access.reconcile(&people, now);
                }
                "move" => {
                    people.get_mut(id).expect("person").zone_id = input["zone"].as_str().map(str::to_owned);
                    access.reconcile(&people, now);
                }
                "reconcile" => access.reconcile(&people, now),
                "remove" => {
                    access.remove(id, input["retain"] == true);
                    let p = people.get_mut(id).expect("person");
                    p.presence = "away";
                }
                "restore" => {
                    people.get_mut(id).expect("person").presence = "online";
                    access.reconcile(&people, now);
                }
                "owner" => {
                    access.owner(zone, input["owner"].as_str());
                }
                "meeting" => {
                    error = access
                        .meeting(
                            zone,
                            &input["sessions"].as_array().expect("sessions").iter().map(|v| v.as_str().expect("session").into()).collect::<Vec<_>>(),
                            &people,
                            now,
                        )
                        .err();
                }
                "action" => {
                    let c = &input["command"];
                    let zone = c["zoneId"].as_str().expect("zone");
                    let command = match c["action"].as_str().expect("action") {
                        "lock" => Action::Lock(c["reason"].as_str().map(str::to_owned)),
                        "unlock" => Action::Unlock,
                        "knock" => Action::Knock(input["knockId"].as_str().expect("knock").into()),
                        "cancel-knock" => Action::Cancel,
                        "admit" => Action::Admit(c["knockId"].as_str().expect("knock").into()),
                        "decline" => Action::Decline(c["knockId"].as_str().expect("knock").into()),
                        "revoke" => Action::Revoke(c["targetSessionId"].as_str().expect("target").into()),
                        _ => panic!("unsupported command"),
                    };
                    error = access.apply(id, zone, c["expectedRevision"].as_u64().expect("revision"), command, &people, now).err();
                }
                _ => panic!("unsupported step"),
            }
            assert_eq!(error.map(Value::from).unwrap_or(Value::Null), step["error"], "step {index} {input}");
            let locked: Vec<_> = access.zones.iter().filter(|(_, z)| z.locked).map(|(id, _)| id.clone()).collect();
            assert_eq!(json!(locked), step["locked"], "locks at {index}");
            for expected in step["snapshots"].as_array().expect("snapshots") {
                let id = expected["id"].as_str().expect("id");
                let zone = expected["zone"].as_str().expect("zone");
                let snapshot = access.snapshot(id, zone, &people, now, "ready").expect("snapshot");
                assert_eq!(serde_json::to_value(snapshot).expect("snapshot serialization"), expected["value"], "step {index}, {id}, {zone}");
                let z = &access.zones[zone];
                let p = &people[id];
                assert_eq!(json!(z.can_enter(id, p, now)), expected["canEnter"], "entry at {index}");
                assert_eq!(json!(z.may_hear(id, p, now)), expected["mayHear"], "hearing at {index}");
            }
        }
    }
}
