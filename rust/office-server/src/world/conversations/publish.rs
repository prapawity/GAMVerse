use super::*;

impl World {
    pub(super) fn refresh_public(&mut self) {
        let summaries = self
            .talk
            .groups
            .iter()
            .filter_map(|g| {
                let target = &g.media_target.id;
                if g.kind == "private" || self.locked(target) {
                    return None;
                }
                let first = self.people.get(&g.members.first()?.session_id)?;
                let (name, location) = if g.kind == "meeting" {
                    let zone = self.map.zones.iter().find(|z| z.id == *target)?;
                    let name = self.map.zone_metadata.get(target)?.1.clone();
                    (name, Location { x: zone.x, z: zone.z })
                } else {
                    ("Nearby conversation".to_owned(), Location { x: first.position.x, z: first.position.z })
                };
                Some(Summary {
                    id: g.id.clone(),
                    kind: g.kind,
                    name,
                    location,
                    participant_count: g.members.len(),
                    participant_names: g.members.iter().take(MAX_NAMES).map(|m| m.display_name.clone()).collect(),
                })
            })
            .take(MAX_SUMMARIES)
            .collect::<Vec<_>>();
        if summaries != self.talk.summaries || self.talk.public_revision == 0 {
            self.talk.summaries = summaries;
            self.talk.public_revision += 1;
            self.talk.public_changed = true;
        }
    }
    pub fn take_room_activity(&mut self) -> Vec<(String, &'static str, Arc<str>)> {
        std::mem::take(&mut self.talk.activity)
    }
    /// Group the common envelopes once. An admission lease is for its holder only.
    pub fn take_snapshots(&mut self) -> Vec<(Vec<String>, Value)> {
        let t = &mut self.talk;
        let mut batches = Vec::new();
        if std::mem::take(&mut t.changes) {
            let mut alone: BTreeSet<_> = t.listeners.keys().collect();
            for group in &t.groups {
                let mut shared = vec![];
                for m in &group.members {
                    alone.remove(&m.session_id);
                    if m.lease.is_some() {
                        batches.push((vec![m.session_id.clone()], t.snapshot(Some(group), m.lease.as_deref())));
                    } else {
                        shared.push(m.session_id.clone());
                    }
                }
                if !shared.is_empty() {
                    batches.push((shared, t.snapshot(Some(group), None)));
                }
            }
            if !alone.is_empty() {
                batches.push((alone.into_iter().cloned().collect(), t.snapshot(None, None)));
            }
        }
        if std::mem::take(&mut t.public_changed) {
            batches.push((t.listeners.keys().cloned().collect(), t.public()));
        }
        batches
    }
    pub fn spatial_state(&self, id: &str) -> Vec<Value> {
        let Some(listener) = self.talk.listeners.get(id) else { return vec![] };
        let peers: BTreeSet<_> = listener.peers.iter().copied().collect();
        let peers = self.talk.listeners.iter().filter(|(_, l)| peers.contains(&l.serial)).map(|(s, _)| s.clone()).collect();
        let active = listener.zone.as_ref().and_then(|z| self.map.zone_metadata.get(z)).is_some_and(|m| m.0 == "meeting");
        let locks: Vec<_> = self.map.zones.iter().filter(|z| self.locked(&z.id)).map(|z| &z.id).collect();
        vec![
            event("spotlight-state", json!({"epoch":self.talk.spotlight,"usernames":[]})),
            TalkNotice::Peers(peers).frame(),
            TalkNotice::Group(listener.group.clone()).frame(),
            event("meeting-zone", json!({"meetingId":"lobby","active":active})),
            Notice::Zone(listener.zone.clone(), listener.zone.as_ref().is_some_and(|z| self.locked(z))).frame(&self.map),
            event("zone-locks", json!({"zoneIds":locks})),
        ]
    }
}
impl Conversations {
    pub(super) fn public(&self) -> Value {
        event(
            "public-conversations",
            json!({"officeId":self.office,"roomIncarnationId":self.incarnation,"revision":self.public_revision,"conversations":self.summaries}),
        )
    }
    pub(super) fn snapshot(&self, group: Option<&Conversation>, lease: Option<&str>) -> Value {
        let mut payload = json!({"officeId":self.office,"roomIncarnationId":self.incarnation,"revision":self.revision,"conversation":group});
        if let Some(lease) = lease {
            payload["admissionLeaseId"] = lease.into();
        }
        event("conversation-snapshot", payload)
    }
}

impl World {
    pub fn standing(&self) -> Value {
        let mut names = BTreeMap::new();
        let mut people = Vec::new();
        for person in self.people.values().filter(|p| p.online()) {
            let username = person.profile.username.as_str();
            names.insert(username, person.name());
            if !person.ghost && person.sitting.is_none() && !person.mount.driving() {
                people.push(json!({"username":username,"x":person.position.x,"z":person.position.z}));
            }
        }
        let mut names: Vec<_> = names.values().copied().collect();
        names.sort_unstable();
        json!({"names":names,"people":people})
    }
}
