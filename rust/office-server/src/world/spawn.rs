use super::{Person, Pose, World};
use office_rules::{Position, arrival::can_walk_away, collision::World as Rules, js_math::hypot};
use serde_json::Value;
use std::collections::HashSet;
use std::sync::Arc;
const LARGE_WORLD_WIDTH_M: f64 = 30.0;
const LARGE_SPAWN_STEP_M: f64 = 2.2;
const SMALL_SPAWN_STEP_M: f64 = 0.94;
const BOUNDARY_INSET_M: f64 = 1.0;
const MIN_SPAWN_SEPARATION_M: f64 = 0.9;
const MAX_CLOSED_PLACES: usize = 20_000;

impl World {
    pub(super) fn spawn_person(
        &self,
        id: &str,
        profile: &Value,
        preferred: Option<Position>,
        occupied: &[Position],
        grid: Option<&office_rules::collision::BlockerGrid>,
    ) -> Option<Person> {
        let mut person = Person::new(profile, Position { x: 0., z: 0. })?;
        person.world_version = self.world_version;
        person.access = Arc::from(
            self.access
                .zones
                .values()
                .filter(|z| self.access.fenced.contains(&z.geometry.id) || z.locked && !z.can_enter(id, &person, self.access.now_ms))
                .map(|z| z.blocker())
                .collect::<Vec<_>>(),
        );
        let mut rules = super::vehicles::travel_rules(&self.map, grid, None, false, false);
        rules.access = &person.access;
        let at = self.spawn(preferred, occupied, rules)?;
        person.position = at;
        person.marker = Pose::new(at, 0.);
        person.vehicle = person.marker;
        Some(person)
    }

    pub(super) fn spawn(&self, preferred: Option<Position>, occupied: &[Position], rules: Rules) -> Option<Position> {
        self.map.spawn(preferred, occupied, rules, &|| false)
    }
}

impl super::FinishedMap {
    pub(super) fn spawn(&self, preferred: Option<Position>, occupied: &[Position], rules: Rules, cancelled: &dyn Fn() -> bool) -> Option<Position> {
        let available = |p: Position| {
            (p.x as f32).is_finite()
                && (p.z as f32).is_finite()
                && rules.is_walkable(p)
                && occupied.iter().all(|o| hypot(o.x - p.x, o.z - p.z) >= MIN_SPAWN_SEPARATION_M)
        };
        let mut closed = HashSet::new();
        let mut first = None;
        let mut consider = |p: Position| {
            if !available(p) {
                return None;
            }
            if first.is_none() {
                first = Some(p);
            }
            if closed.len() > MAX_CLOSED_PLACES {
                return first;
            }
            can_walk_away(p, &rules, &mut closed).then_some(p)
        };
        for p in preferred.into_iter().chain(self.spawn_points.iter().copied()) {
            if cancelled() {
                return None;
            }
            if let Some(at) = consider(p) {
                return Some(at);
            }
        }
        let step = if self.width > LARGE_WORLD_WIDTH_M { LARGE_SPAWN_STEP_M } else { SMALL_SPAWN_STEP_M };
        let columns = ((self.width - 2.0 * BOUNDARY_INSET_M) / step).floor().max(1.0) as usize;
        let rows = ((self.depth - 2.0 * BOUNDARY_INSET_M) / step).floor().max(1.0) as usize;
        for row in 0..rows {
            for column in 0..columns {
                if cancelled() {
                    return None;
                }
                let p =
                    Position { x: -self.width / 2.0 + BOUNDARY_INSET_M + column as f64 * step, z: -self.depth / 2.0 + BOUNDARY_INSET_M + row as f64 * step };
                if let Some(at) = consider(p) {
                    return Some(at);
                }
            }
        }
        first
    }
}
