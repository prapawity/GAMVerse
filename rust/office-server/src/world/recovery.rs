use super::{FinishedMap, World, notices::Notice};
use office_rules::{Position, arrival::can_walk_away, js_math::hypot};

use std::collections::{HashMap, HashSet};
use std::sync::LazyLock;
const STEP_M: f64 = 0.25;
const REACH_M: f64 = 12.0;
const SCAN_INTERVAL_MS: u64 = 500;
const MAX_STEP_M: f64 = 0.3;
const PERSON_SPACING_M: f64 = 0.9;
static OFFSETS: LazyLock<Vec<Position>> = LazyLock::new(|| {
    let mut offsets = Vec::new();
    let steps = (REACH_M / STEP_M).round() as i32;
    for row in -steps..=steps {
        for col in -steps..=steps {
            let offset = Position { x: col as f64 * STEP_M, z: row as f64 * STEP_M };
            if hypot(offset.x, offset.z) <= REACH_M {
                offsets.push(offset);
            }
        }
    }
    offsets.sort_by(|a, b| hypot(a.x, a.z).total_cmp(&hypot(b.x, b.z)));
    offsets
});

impl World {
    pub(super) fn recover_blocked(&mut self, now_ms: u64) {
        if now_ms < self.next_recovery_ms {
            return;
        }
        self.next_recovery_ms = now_ms.saturating_add(SCAN_INTERVAL_MS);
        let rules = self.vehicles.rules(&self.map, None, false, false);
        let blocked: Vec<_> =
            self.people.iter().filter(|(_, p)| !p.ghost && !p.mount.driving() && !rules.is_walkable(p.position)).map(|(id, _)| id.clone()).collect();
        for id in blocked {
            if self.free_near(&id) && self.people[&id].sitting.is_none() {
                self.directed.push((id, Notice::MovedAside("placed")));
            }
        }
    }

    pub(super) fn free_near(&mut self, id: &str) -> bool {
        let Some(person) = self.people.get(id) else {
            return false;
        };
        if person.mount.driving() {
            return false;
        }
        let from = person.position;
        let mut rules = self.vehicles.rules(&self.map, None, false, false);
        rules.access = &person.access;
        if rules.is_walkable(from) {
            return false;
        }
        let others: Vec<_> = self.people.iter().filter(|(other, _)| other.as_str() != id).map(|(_, p)| p.position).collect();
        if let Some(at) = self.map.free_place_near(from, &others, rules, &|| false) {
            if let Some(p) = self.people.get_mut(id) {
                p.position = at;
            }
            return true;
        }
        false
    }
}

impl FinishedMap {
    pub(super) fn free_place_near(
        &self,
        from: Position,
        others: &[Position],
        rules: office_rules::collision::World,
        cancelled: &dyn Fn() -> bool,
    ) -> Option<Position> {
        let height = self.ground.height(from.x, from.z);
        let room = |at: Position| {
            self.recovery_zones
                .iter()
                .find(|zone| (at.x - zone.x).abs() <= zone.width / 2.0 && (at.z - zone.z).abs() <= zone.depth / 2.0)
                .map(|z| z.id.as_str())
        };
        let original_room = room(from);
        let mut open_cells = HashMap::new();
        for pass in 0..3 {
            for offset in OFFSETS.iter() {
                if cancelled() {
                    return None;
                }
                let at = Position { x: from.x + offset.x, z: from.z + offset.z };
                let level = (self.ground.height(at.x, at.z) - height).abs() <= MAX_STEP_M;
                if (pass == 0 && (room(at) != original_room || !level)) || (pass == 1 && !level) {
                    continue;
                }
                if !rules.is_walkable(at) || others.iter().any(|other| hypot(other.x - at.x, other.z - at.z) < PERSON_SPACING_M) {
                    continue;
                }
                let cell = (((at.x / STEP_M) + 0.5).floor() as i64, ((at.z / STEP_M) + 0.5).floor() as i64);
                let open = if let Some(open) = open_cells.get(&cell) {
                    *open
                } else {
                    let mut visited = HashSet::new();
                    let open = can_walk_away(at, &rules, &mut visited);
                    for cell in visited {
                        open_cells.insert(cell, open);
                    }
                    open
                };
                if open {
                    return Some(at);
                }
            }
        }
        None
    }
}
