//! Process-local barriers survive a room draining between prepare and commit.
//! A timeout only bounds installation, never the lifetime of an installed fence.
use serde::{Deserialize, Serialize};
use std::{
    collections::HashMap,
    sync::{Mutex, MutexGuard},
};
use uuid::Uuid;

const MAX_OFFICES: usize = 256;
const MAX_CANCELLED: usize = 1000;
const PREPARE_TTL_MS: u64 = 10_000;
const MAX_SAFE_INTEGER: u64 = (1 << 53) - 1;
pub const CONFLICT: &str = "Another desk change is awaiting live office refresh. Reload before trying again.";
pub const MAP_CHANGED: &str = "The office map changed. Reload before assigning a desk.";
pub const MEDIA_FAILED: &str = "Private desk audio could not be secured.";

#[derive(Clone, Debug, Deserialize, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Fence {
    pub office_id: String,
    pub operation_id: String,
    pub expected_config_version: u64,
    pub new_config_version: u64,
    pub deadline_at_ms: u64,
    pub zone_ids: Vec<String>,
}
pub fn uuid(s: &str) -> Option<Uuid> {
    let id = Uuid::try_parse(s).ok()?;
    id.to_string().eq_ignore_ascii_case(s).then_some(id)
}
impl Fence {
    pub fn valid(&self) -> bool {
        uuid(&self.office_id).is_some()
            && uuid(&self.operation_id).is_some()
            && self.expected_config_version > 0
            && self.expected_config_version.checked_add(1) == Some(self.new_config_version)
            && self.new_config_version <= MAX_SAFE_INTEGER
            && (1..=MAX_SAFE_INTEGER).contains(&self.deadline_at_ms)
            && (1..=2).contains(&self.zone_ids.len())
            && self.zone_ids.windows(2).all(|z| z[0] != z[1])
            && self.zone_ids.iter().all(|id| (1..=512).contains(&id.encode_utf16().count()) && !id.chars().any(|c| c < ' ' || c == '\x7f'))
    }
}

#[derive(Default)]
pub struct Registry(Mutex<State>);
#[derive(Default)]
pub struct State {
    pending: HashMap<Uuid, Fence>,
    cancelled: HashMap<String, u64>,
    overflow_until: u64,
    live: HashMap<Uuid, (String, u64)>,
}
impl Registry {
    // Only short synchronous changes. Never hold this across I/O or room work.
    pub fn state(&self) -> MutexGuard<'_, State> {
        self.0.lock().unwrap_or_else(|poison| poison.into_inner())
    }
}
impl State {
    pub fn current(&self, id: Uuid) -> Option<Fence> {
        self.pending.get(&id).cloned()
    }
    pub fn version(&self, id: Uuid) -> Option<u64> {
        self.live.get(&id).map(|v| v.1)
    }
    pub fn open(&mut self, id: Uuid, room: &str, version: u64) {
        self.live.insert(id, (room.to_owned(), version));
        self.applied(id, version);
    }
    pub fn close(&mut self, id: Uuid, room: &str) {
        if self.live.get(&id).is_some_and(|v| v.0 == room) {
            self.live.remove(&id);
        }
    }
    pub fn prepare(&mut self, id: Uuid, f: Fence, now: u64) -> Result<(), &'static str> {
        if self.version(id).is_some_and(|v| v > f.expected_config_version) {
            return Err(MAP_CHANGED);
        }
        self.cancelled.retain(|_, until| *until >= now);
        if let Some(current) = self.pending.get(&id) {
            return if *current == f { Ok(()) } else { Err(CONFLICT) };
        }
        if self.pending.len() >= MAX_OFFICES
            || self.cancelled.len() >= MAX_CANCELLED
            || self.cancelled.contains_key(&f.operation_id)
            || now <= self.overflow_until
            || !(now..=now.saturating_add(PREPARE_TTL_MS)).contains(&f.deadline_at_ms)
        {
            return Err(CONFLICT);
        }
        self.pending.insert(id, f);
        Ok(())
    }
    pub fn rollback(&mut self, id: Uuid, f: &Fence, now: u64) -> bool {
        self.cancelled.retain(|_, until| *until >= now);
        if f.deadline_at_ms >= now {
            if self.cancelled.len() < MAX_CANCELLED || self.cancelled.contains_key(&f.operation_id) {
                self.cancelled.insert(f.operation_id.clone(), f.deadline_at_ms);
            } else {
                self.overflow_until = self.overflow_until.max(f.deadline_at_ms);
            }
        }
        if self.pending.get(&id).is_some_and(|old| old.operation_id == f.operation_id && old.expected_config_version == f.expected_config_version) {
            self.pending.remove(&id);
            return true;
        }
        false
    }
    pub fn applied(&mut self, id: Uuid, version: u64) {
        if let Some((_, active)) = self.live.get_mut(&id) {
            *active = version;
        }
        if self.pending.get(&id).is_some_and(|f| version >= f.new_config_version) {
            self.pending.remove(&id);
        }
    }
}
#[cfg(test)]
pub(crate) mod tests {
    use super::*;
    pub(crate) fn sample(id: Uuid) -> Fence {
        Fence {
            office_id: id.to_string(),
            operation_id: Uuid::new_v4().to_string(),
            expected_config_version: 10,
            new_config_version: 11,
            zone_ids: vec!["studio".into()],
            deadline_at_ms: 11_000,
        }
    }
    #[test]
    fn cancellation_before_prepare_and_late_rollback_cannot_cross_operations() {
        let mut r = State::default();
        let id = Uuid::new_v4();
        let old = sample(id);
        let next = sample(id);
        assert!(old.valid());
        assert!(!r.rollback(id, &old, 1000));
        assert_eq!(r.prepare(id, old.clone(), 1001), Err(CONFLICT));
        assert!(r.prepare(id, next.clone(), 1001).is_ok());
        assert!(!r.rollback(id, &old, 1002));
        assert_eq!(r.current(id), Some(next.clone()));
        assert!(r.rollback(id, &next, 1002));
    }
    #[test]
    fn an_office_reopened_on_the_committed_version_releases_the_pending_operation() {
        let mut state = State::default();
        let id = Uuid::new_v4();
        let f = sample(id);
        state.prepare(id, f, 1000).unwrap();
        state.open(id, "fresh", 11);
        assert!(state.current(id).is_none());
        assert_eq!(state.version(id), Some(11));
    }

    #[test]
    fn deadlines_do_not_decide_commit_and_only_applied_versions_release() {
        let id = Uuid::new_v4();
        let mut r = State::default();
        let f = sample(id);
        assert!(r.prepare(id, f.clone(), 999).is_err());
        assert!(r.prepare(id, f.clone(), 1000).is_ok());
        assert!(r.prepare(id, f.clone(), 99_000).is_ok());
        let mut different = f.clone();
        different.zone_ids.push("another".into());
        assert_eq!(r.prepare(id, different, 1001), Err(CONFLICT));
        r.open(id, "one", 10);
        r.close(id, "one");
        r.open(id, "two", 10);
        r.applied(id, 10);
        assert_eq!(r.current(id), Some(f.clone()));
        r.applied(id, 11);
        assert!(r.current(id).is_none());
        assert_eq!(r.prepare(id, f, 1100), Err(MAP_CHANGED));
    }
}
