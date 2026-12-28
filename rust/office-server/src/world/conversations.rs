//! Participant-only snapshots and public discovery use the very same groups
//! as media authorization. Only the transport drain builds JSON.
mod actions;
mod publish;
use super::{
    Notice, World, event,
    proximity::{Graph, Point},
    voice::Epochs,
};
use serde::Serialize;
use serde_json::{Value, json};
use std::{
    collections::{BTreeMap, BTreeSet},
    sync::Arc,
};
use uuid::Uuid;

const DISCOVERY_INTERVAL_MS: u64 = 1000;
const MAX_SUMMARIES: usize = 150;
const MAX_NAMES: usize = 8;

#[derive(Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct Member {
    id: String,
    pub session_id: String,
    pub username: String,
    display_name: String,
    character_id: String,
    pub media_identity: String,
    #[serde(skip)]
    lease: Option<String>,
}
#[derive(PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct Target {
    pub id: String,
    pub generation: u64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub available: Option<bool>,
}
#[derive(PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct Conversation {
    pub id: String,
    pub kind: &'static str,
    pub media_target: Target,
    pub members: Vec<Member>,
    #[serde(skip)]
    pub room: String,
}
#[derive(PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
struct Summary {
    id: String,
    kind: &'static str,
    name: String,
    participant_names: Vec<String>,
    participant_count: usize,
    location: Location,
}
#[derive(PartialEq, Serialize)]
struct Location {
    x: f64,
    z: f64,
}

#[derive(Default)]
struct Listener {
    serial: u64,
    identity: String,
    peers: Vec<u64>,
    group: Option<String>,
    zone: Option<String>,
    next_read: u64,
    next_approach: u64,
    approaching: Option<String>,
    intent: u64,
}
#[derive(Default)]
pub(super) struct Conversations {
    pub office: String,
    pub incarnation: String,
    pub epoch_ms: u64,
    pub spotlight: String,
    serial: u64,
    listeners: BTreeMap<String, Listener>,
    graph: Graph,
    pub epochs: Epochs,
    pub groups: Vec<Conversation>,
    revision: u64,
    next_public: u64,
    locks: Vec<String>,
    changes: bool,
    summaries: Vec<Summary>,
    public_revision: u64,
    public_changed: bool,
    activity: Vec<(String, &'static str, Arc<str>)>,
}
pub(super) enum TalkNotice {
    Peers(Vec<String>),
    Group(Option<String>),
    Presence { direction: &'static str, display_name: String, zone: String },
    Approach { request: String, failure: Option<&'static str> },
}
impl TalkNotice {
    pub(super) fn frame(self) -> Value {
        match self {
            Self::Peers(ids) => event("proximity", json!({"sessionIds":ids})),
            Self::Group(id) => event("proximity-group", json!({"groupId":id})),
            Self::Presence { direction, display_name, zone } => event("room-presence", json!({"direction":direction,"displayName":display_name,"zoneId":zone})),
            Self::Approach { request, failure } => event(
                "approach-conversation-result",
                match failure {
                    None => json!({"requestId":request,"status":"started"}),
                    Some(message) => json!({"requestId":request,"status":"unreachable","message":message}),
                },
            ),
        }
    }
}
impl Conversations {
    pub(super) fn new(office: String, epoch_ms: u64) -> Self {
        Self { office, epoch_ms, incarnation: Uuid::new_v4().to_string(), spotlight: super::proximity::new_key(), ..Default::default() }
    }
}
impl World {
    pub fn bind_voice(&mut self, id: &str, hash: &str, now: u64) {
        let Some(person) = self.people.get_mut(id) else { return };
        self.talk.serial += 1;
        let listener = self.talk.listeners.entry(id.into()).or_default();
        if listener.serial == 0 {
            listener.serial = self.talk.serial;
        }
        listener.identity = format!("{}-{}", person.profile.username, hash.get(..16).unwrap_or(hash));
        listener.next_read = 0;
        listener.approaching = None;
        let zone = office_rules::zones::zone_at(person.position, &self.map.zones, None);
        person.zone_id = zone.map(|z| z.id.clone());
        if let Some(zone) = zone {
            self.directed.push((id.into(), Notice::Zone(Some(zone.id.clone()), self.locked(&zone.id))));
        }
        self.private_reconcile(now);
        self.refresh_voice(now);
    }
    pub(super) fn forget_talk(&mut self, id: &str) {
        self.meet_depart(id);
        self.end_spotlight_listener(id);
        self.talk.listeners.remove(id);
    }
    pub fn refresh_voice(&mut self, now: u64) {
        // A room can tick and complete owner checks before the first join.
        // Leave both initial revisions for the first listener.
        if self.talk.listeners.is_empty() && self.talk.revision == 0 {
            return;
        }
        self.meet_tick(now);
        self.update_listeners(now);
        let next = self.group_members();
        let changed = next != self.talk.groups || self.talk.revision == 0;
        if changed {
            self.evict_departures(&next);
            self.talk.groups = next;
            self.talk.revision += 1;
            self.talk.changes = true;
        }
        let locks = self.locked_ids();
        if changed || self.talk.locks != locks || now >= self.talk.next_public {
            self.talk.locks = locks;
            self.talk.next_public = now.saturating_add(DISCOVERY_INTERVAL_MS);
            self.refresh_public();
        }
    }

    fn update_listeners(&mut self, now: u64) {
        let mut eligible = Vec::new();
        let mut transitions = Vec::new();
        for (id, l) in &mut self.talk.listeners {
            let Some(p) = self.people.get(id) else { continue };
            let zone = p.zone_id.as_ref().filter(|_| p.online());
            if l.zone.as_ref() != zone {
                for (z, direction) in [(l.zone.as_ref(), "exit"), (zone, "enter")] {
                    let Some(z) = z else { continue };
                    let Some((kind, name)) = self.map.zone_metadata.get(z) else { continue };
                    let activity = match (kind.as_str(), direction) {
                        ("meeting", "enter") => "meeting.enter",
                        ("meeting", _) => "meeting.leave",
                        (_, "enter") => "private.enter",
                        _ => "private.leave",
                    };
                    self.talk.activity.push((p.profile.username.clone(), activity, name.as_str().into()));
                    transitions.push((id.clone(), z.clone(), direction, p.name().to_owned()));
                }
                l.zone = zone.cloned();
            }
            if zone.is_some() || !p.online() {
                if l.group.take().is_some() {
                    self.directed.push((id.clone(), Notice::Talk(TalkNotice::Group(None))));
                }
                l.peers.clear();
                continue;
            }
            let indoor = self.map.indoor.iter().find_map(|a| a.at(p.position));
            eligible.push((id.clone(), Point { serial: l.serial, at: p.position, indoor }));
        }
        for (id, zone, direction, display_name) in transitions {
            for (other, listener) in &self.talk.listeners {
                if (other != &id || direction == "enter") && listener.zone.as_ref() == Some(&zone) {
                    self.directed
                        .push((other.clone(), Notice::Talk(TalkNotice::Presence { direction, display_name: display_name.clone(), zone: zone.clone() })));
                }
            }
        }
        eligible.sort_unstable_by_key(|(_, p)| p.serial);
        let (ids, points): (Vec<_>, Vec<_>) = eligible.into_iter().unzip();
        let graph = &mut self.talk.graph;
        graph.update(&points, self.map.farthest_talk_m + super::finished::VOICE_EDGE_M, now);
        for (i, id) in ids.iter().enumerate() {
            let Some(l) = self.talk.listeners.get_mut(id) else { continue };
            let peers = &graph.peers[i];
            if !l.peers.iter().copied().eq(peers.iter().map(|&j| points[j].serial)) {
                l.peers = peers.iter().map(|&j| points[j].serial).collect();
                self.directed.push((id.clone(), Notice::Talk(TalkNotice::Peers(peers.iter().map(|&j| ids[j].clone()).collect()))));
            }
            if l.group != graph.groups[i] {
                l.group.clone_from(&graph.groups[i]);
                self.directed.push((id.clone(), Notice::Talk(TalkNotice::Group(l.group.clone()))));
            }
        }
    }

    fn group_members(&mut self) -> Vec<Conversation> {
        let mut candidates = BTreeMap::<(String, &str), Vec<Member>>::new();
        for (session_id, l) in &self.talk.listeners {
            let Some(p) = self.people.get(session_id).filter(|p| p.online()) else { continue };
            let (target, kind, lease) = if let Some(zone) = &l.zone {
                if !self.may_hear(session_id, zone) {
                    continue;
                }
                let kind = if self.map.zone_metadata.get(zone).is_some_and(|m| m.0 == "meeting") { "meeting" } else { "private" };
                (zone, kind, self.lease(session_id, zone))
            } else if let Some(group) = &l.group {
                (group, "proximity", None)
            } else {
                continue;
            };
            candidates.entry((target.clone(), kind)).or_default().push(Member {
                id: p.profile.username.clone(),
                session_id: session_id.clone(),
                username: p.profile.username.clone(),
                display_name: p.name().into(),
                character_id: p.profile.character_id.clone(),
                media_identity: l.identity.clone(),
                lease,
            });
        }
        let mut groups: Vec<_> = candidates
            .into_iter()
            .map(|((target, kind), mut members)| {
                members.sort_by(|a, b| a.id.cmp(&b.id));
                let (id, generation, available, room) = if kind == "proximity" {
                    (String::new(), 0, None, format!("office-{}-proximity-{target}", self.talk.office))
                } else {
                    let epoch = self.talk.epochs.get(&self.talk.office, &target);
                    (format!("{}:{kind}:{target}", self.talk.incarnation), epoch.generation, Some(epoch.ready()), epoch.room.clone())
                };
                Conversation { id, kind, media_target: Target { id: target, generation, available }, members, room }
            })
            .collect();
        continue_groups(&mut groups, &self.talk.groups);
        groups
    }
}

fn continue_groups(groups: &mut [Conversation], previous: &[Conversation]) {
    let mut by_user = BTreeMap::new();
    for (i, group) in previous.iter().enumerate().filter(|(_, c)| c.kind == "proximity") {
        for m in &group.members {
            by_user.insert(&m.username, i);
        }
    }
    let mut claims = vec![];
    for (i, g) in groups.iter().enumerate().filter(|(_, g)| g.kind == "proximity") {
        let mut counts = BTreeMap::<usize, usize>::new();
        for m in &g.members {
            if let Some(&j) = by_user.get(&m.username) {
                *counts.entry(j).or_default() += 1;
            }
        }
        for (j, count) in counts {
            let old = &previous[j];
            claims.push((old.media_target.id != g.media_target.id, std::cmp::Reverse(count), &old.id, i, j));
        }
    }
    claims.sort_unstable();
    let mut used = BTreeSet::new();
    for (changed, _, id, i, j) in claims {
        if groups[i].id.is_empty() && used.insert(j) {
            groups[i].id = id.clone();
            groups[i].media_target.generation = previous[j].media_target.generation + u64::from(changed);
        }
    }
    for g in groups.iter_mut().filter(|g| g.id.is_empty()) {
        g.id = Uuid::new_v4().to_string();
    }
}

impl World {
    pub fn spotlight_listener(&mut self, id: &str) -> Option<(String, String, String)> {
        let username = self.target(id)?.profile.username.clone();
        let identity = self.talk.listeners.get(id)?.identity.clone();
        self.talk.epochs.listening.insert(id.into(), identity.clone());
        Some((username, identity, self.talk.spotlight.clone()))
    }
}
