//! Workers checked the static map and a snapshot of the vehicles. Only the
//! moving layer can change within this map. Share the six checks between
//! arrivals from workers and active routes, resuming after the last check.
use super::{
    World,
    progress::{Walk, walkable_length},
    searches::{Answer, Pending},
};
use office_rules::collision::BlockerGrid;

const WAYS_PER_TICK: usize = 6;
#[derive(Default)]
pub(super) struct WayChecks {
    remaining: usize,
    next: usize,
    current: usize,
}
impl WayChecks {
    pub fn begin(&mut self, count: usize) -> usize {
        self.remaining = WAYS_PER_TICK;
        self.next % count.max(1)
    }
    pub fn visiting(&mut self, index: usize) {
        self.current = index;
    }
    fn charge(&mut self) {
        self.remaining -= 1;
        self.next = self.current + 1;
    }
}

impl World {
    fn way_clear(&mut self, id: &str, points: &[office_rules::Position], static_changed: bool) -> bool {
        self.ways.charge();
        let p = &self.people[id];
        let empty = BlockerGrid::default();
        let mut rules = self.vehicles.rules(&self.map, p.mount.driver(), false, false);
        // Static legs were checked on the worker. A changed first link has
        // already been rejoined against both layers by Pending::poll.
        if !static_changed {
            rules.fixed = &empty;
        }
        rules.access = &p.access;
        walkable_length(p.position, points, &rules, &|| false).is_some()
    }
    pub(super) fn poll_route(&mut self, id: &str, pending: &mut Pending) -> Option<Answer> {
        let dirty = pending.revision != self.vehicles.revision;
        if dirty && self.ways.remaining == 0 {
            return None;
        }
        let p = &self.people[id];
        let mut rules = self.vehicles.rules(&self.map, p.mount.driver(), false, false);
        rules.access = &p.access;
        let answer = pending.poll(&self.map, p.position, rules)?;
        if dirty
            && let Answer::Found(route, _) = &answer
            && !self.way_clear(id, &route.points, false)
        {
            return Some(Answer::Blocked);
        }
        Some(answer)
    }
    pub(super) fn blocked_way(&mut self, id: &str, walk: &mut Walk) -> bool {
        if (!walk.static_changed && walk.revision == self.vehicles.revision) || self.ways.remaining == 0 {
            return false;
        }
        walk.revision = self.vehicles.revision;
        let static_changed = std::mem::take(&mut walk.static_changed);
        !self.way_clear(id, walk.remaining(), static_changed)
    }
}
