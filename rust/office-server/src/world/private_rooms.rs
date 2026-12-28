use super::{
    Notice, World,
    private_access::{Action, ResultNotice},
};
use office_rules::collision::Blocker;
use serde_json::Value;
use std::{collections::BTreeMap, sync::Arc};
const ACTION_INTERVAL_MS: u64 = 1_000;
const RESULTS_MAX_COUNT: usize = 256;
const ACCESS_DENIED: &str = "Room access is unavailable. Refresh and try again.";
const ACTION_BUSY: &str = "Wait a moment before changing room access again.";

impl World {
    pub fn private_owner(&self, zone: &str) -> Option<&str> {
        self.access.zones.get(zone)?.owner.as_deref()
    }
    pub fn locked(&self, zone: &str) -> bool {
        self.fence_active(zone) || self.access.zones.get(zone).is_some_and(|z| z.locked)
    }
    pub fn locked_ids(&self) -> Vec<String> {
        self.map
            .zones
            .iter()
            .filter(|z| self.locked(&z.id))
            .map(|z| z.id.clone())
            .chain(self.access.fenced.iter().filter(|id| !self.access.zones.contains_key(*id)).cloned())
            .collect()
    }
    pub fn room_locked(&self, zone: &str) -> bool {
        self.locked(zone)
    }
    pub fn room_may_enter(&self, id: &str, zone: &str) -> bool {
        !self.locked(zone)
            || !self.fence_active(zone)
                && self.access.zones.get(zone).is_some_and(|z| self.people.get(id).is_some_and(|p| z.can_enter(id, p, self.access.now_ms)))
    }
    pub fn may_hear(&self, id: &str, zone: &str) -> bool {
        !self.fence_active(zone) && self.access.zones.get(zone).is_some_and(|z| self.people.get(id).is_some_and(|p| z.may_hear(id, p, self.access.now_ms)))
    }
    pub fn lease(&self, id: &str, zone: &str) -> Option<String> {
        self.access.zones.get(zone)?.admissions.get(id).filter(|a| a.expires_at_ms.is_some() && self.may_hear(id, zone)).and_then(|a| a.lease.clone())
    }
    pub fn lock_for_meeting(&mut self, zone: &str, sessions: &[String]) -> bool {
        if self.fence_active(zone) || self.access.meeting(zone, sessions, &self.people, self.access.now_ms).is_err() {
            return false;
        }
        self.refresh_private_overlays();
        self.publish_private_locks();
        self.publish_private();
        true
    }
    pub fn private_owners(&mut self, owners: &BTreeMap<String, String>, now_ms: u64) {
        let mut changed = Vec::new();
        for (zone, owner) in owners {
            if self.access.owner(zone, (!owner.is_empty()).then_some(owner.as_str())) {
                changed.push(zone.clone());
            }
        }
        for zone in changed {
            self.rotate_voice(&zone);
        }
        self.private_reconcile(now_ms);
    }
    pub fn voice_changed(&mut self, zone: &str) {
        if let Some(z) = self.access.zones.get_mut(zone) {
            z.revision = z.revision.saturating_add(1);
        }
        self.publish_private();
    }
    pub(super) fn refresh_private_overlays(&mut self) {
        if !self.access.overlay_dirty {
            return;
        }
        self.access.overlay_dirty = false;
        let now = self.access.now_ms.saturating_sub(self.talk.epoch_ms);
        for (id, p) in &mut self.people {
            let denied: Vec<Blocker> = self
                .access
                .zones
                .values()
                .filter(|z| self.access.fenced.contains(&z.geometry.id) || z.locked && !z.can_enter(id, p, self.access.now_ms))
                .map(|z| z.blocker())
                .collect();
            if p.access.as_ref() != denied.as_slice() {
                p.access = Arc::from(denied);
                // Changing an overlay invalidates the old path, not the person's
                // destination. The next step checks admission again.
                match &mut p.travel {
                    Some(super::travel::Travel::Journey(j)) => j.map_changed(&self.map, &self.map, now),
                    Some(super::travel::Travel::Follow(f)) => f.map_changed(now),
                    None => {}
                }
            }
        }
    }
    pub fn private_reconcile(&mut self, now_ms: u64) {
        self.access.office = self.talk.office.clone();
        self.access.incarnation = self.talk.incarnation.clone();
        self.access.reconcile(&self.people, now_ms.saturating_add(self.talk.epoch_ms));
        self.refresh_private_overlays();
        self.publish_private_locks();
        self.publish_private();
    }
    fn publish_private_locks(&mut self) {
        let locks = self.locked_ids();
        if locks != self.access.published_locks {
            self.access.published_locks = locks.clone();
            for (id, p) in &self.people {
                if !p.online() {
                    continue;
                }
                self.directed.push((id.clone(), Notice::ZoneLocks(locks.clone())));
                if let Some(zone) = p.zone_id.as_ref() {
                    self.directed.push((id.clone(), Notice::Zone(Some(zone.clone()), self.locked(zone))));
                }
            }
        }
    }
    fn publish_private(&mut self) {
        let changed: Vec<_> = self
            .access
            .watches
            .iter()
            .filter_map(|(id, (zone, revision))| {
                let z = self.access.zones.get(zone)?;
                (z.revision != *revision).then(|| (id.clone(), zone.clone(), z.revision))
            })
            .collect();
        for (id, zone, revision) in changed {
            self.access.watches.insert(id.clone(), (zone.clone(), revision));
            if self.target(&id).is_some()
                && let Some(snapshot) = self.access.snapshot(
                    &id,
                    &zone,
                    &self.people,
                    self.access.now_ms,
                    if self.fence_active(&zone) { "rotating" } else { self.voice_state(&zone) },
                )
            {
                self.tell(&id, Notice::PrivateSnapshot(snapshot));
            }
        }
    }
    fn private_snapshot_notice(&mut self, id: &str, zone: &str) {
        if let Some(snapshot) = self.access.snapshot(id, zone, &self.people, self.access.now_ms, self.voice_state(zone)) {
            let revision = self.access.zones[zone].revision;
            self.access.watches.insert(id.into(), (zone.into(), revision));
            self.tell(id, Notice::PrivateSnapshot(snapshot));
        }
    }
    pub(super) fn private_remove(&mut self, id: &str, retain: bool) {
        self.access.remove(id, retain);
        self.access.watches.remove(id);
        self.access.last_reads.remove(id);
        self.access.last_actions.remove(id);
    }
    pub fn private_event(&mut self, id: &str, name: &str, payload: &Value, now_ms: u64, authorized: bool) {
        if !crate::protocol::valid_event(name, payload, true) {
            return;
        }
        self.private_reconcile(now_ms);
        let Some(zone) = payload.get("zoneId").and_then(Value::as_str) else { return };
        let legacy = name == "zone-lock";
        if legacy && !self.access.zones.contains_key(zone) {
            return;
        }
        let request = if legacy { uuid::Uuid::new_v4().to_string() } else { payload.get("requestId").and_then(Value::as_str).unwrap_or("").into() };
        let action = name != "private-zone-access-request";
        if self.fence_active(zone) {
            self.tell(id, Notice::PrivateResult(ResultNotice { request_id: request, ok: false, error: Some(ACCESS_DENIED) }));
            return;
        }
        if action && let Some((_, result)) = self.access.results.iter().find(|(session, result)| session == id && result.request_id == request) {
            self.tell(id, Notice::PrivateResult(result.clone()));
            return;
        }
        let now = self.access.now_ms;
        let previous = if action { self.access.last_actions.get(id) } else { self.access.last_reads.get(id) };
        let error = if previous.is_some_and(|t| now.saturating_sub(*t) < ACTION_INTERVAL_MS) {
            Some(ACTION_BUSY)
        } else if !authorized || self.target(id).is_none() || !self.access.zones.contains_key(zone) {
            Some(ACCESS_DENIED)
        } else {
            None
        };
        if let Some(error) = error {
            self.tell(id, Notice::PrivateResult(ResultNotice { request_id: request, ok: false, error: Some(error) }));
            return;
        }
        if !action {
            self.access.last_reads.insert(id.into(), now);
            self.private_snapshot_notice(id, zone);
            self.tell(id, Notice::PrivateResult(ResultNotice { request_id: request, ok: true, error: None }));
            return;
        }
        self.access.last_actions.insert(id.into(), now);
        let revision = if legacy { self.access.zones[zone].revision } else { payload.get("expectedRevision").and_then(Value::as_u64).unwrap_or(u64::MAX) };
        let action = if legacy {
            if payload["locked"] == true { Action::Lock(None) } else { Action::Unlock }
        } else {
            match payload["action"].as_str() {
                Some("lock") => Action::Lock(payload.get("reason").and_then(Value::as_str).map(str::trim).filter(|s| !s.is_empty()).map(str::to_owned)),
                Some("unlock") => Action::Unlock,
                Some("knock") => Action::Knock(uuid::Uuid::new_v4().to_string()),
                Some("cancel-knock") => Action::Cancel,
                Some("admit") => Action::Admit(payload["knockId"].as_str().unwrap_or("").into()),
                Some("decline") => Action::Decline(payload["knockId"].as_str().unwrap_or("").into()),
                Some("revoke") => Action::Revoke(payload["targetSessionId"].as_str().unwrap_or("").into()),
                Some("retry-media") => Action::Retry,
                _ => return,
            }
        };
        let security_changed = match action {
            Action::Lock(_) => !self.locked(zone),
            Action::Unlock | Action::Admit(_) | Action::Revoke(_) => true,
            _ => false,
        };
        let outcome = if matches!(action, Action::Retry) {
            let allowed = self.access.zones.get(zone).is_some_and(|z| z.revision == revision && self.people.get(id).is_some_and(|p| z.moderator(id, p, now)));
            if !allowed {
                self.access.apply(id, zone, revision, action, &self.people, now)
            } else if self.retry_voice(zone, now_ms) {
                Ok(())
            } else {
                Err("Room audio retry is not ready. Try again shortly.")
            }
        } else {
            self.access.apply(id, zone, revision, action, &self.people, now)
        };
        if outcome.is_ok()
            && security_changed
            && let Some(z) = self.access.zones.get_mut(zone)
        {
            z.revision = z.revision.saturating_add(1);
        }
        // Security changes preserve the media room. Reconcile records departed
        // hearers for the voice worker and replaces every affected access overlay.
        self.private_reconcile(now_ms);
        let result = ResultNotice { request_id: request, ok: outcome.is_ok(), error: outcome.err() };
        self.access.results.push_back((id.into(), result.clone()));
        while self.access.results.len() > RESULTS_MAX_COUNT {
            self.access.results.pop_front();
        }
        self.private_snapshot_notice(id, zone);
        self.tell(id, Notice::PrivateResult(result));
    }
}

#[cfg(test)]
mod tests;
