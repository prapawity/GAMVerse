//! Arrival ground search from shared/mapAccess.ts.
use crate::{Position, collision::World};
use std::collections::HashSet;
const ARRIVAL_STEP_M: f64 = 0.25;
const ARRIVAL_AREA_M2: f64 = 100.0;

pub fn can_walk_away(from: Position, world: &World<'_>, closed: &mut HashSet<(i64, i64)>) -> bool {
    let safe_cell = (i64::MAX / 8) as f64;
    if !from.x.is_finite() || !from.z.is_finite() || (from.x / ARRIVAL_STEP_M).abs() > safe_cell || (from.z / ARRIVAL_STEP_M).abs() > safe_cell {
        return false;
    }
    let i0 = (from.x / ARRIVAL_STEP_M + 0.5).floor() as i64;
    let j0 = (from.z / ARRIVAL_STEP_M + 0.5).floor() as i64;
    if !closed.insert((i0, j0)) {
        return false;
    }
    let mut places = vec![(i0, j0)];
    let mut index = 0;
    while index < places.len() {
        let (i, j) = places[index];
        for (column, row) in [(i + 1, j), (i - 1, j), (i, j + 1), (i, j - 1)] {
            if closed.contains(&(column, row))
                || !world.is_walkable(Position { x: from.x + (column - i0) as f64 * ARRIVAL_STEP_M, z: from.z + (row - j0) as f64 * ARRIVAL_STEP_M })
            {
                continue;
            }
            closed.insert((column, row));
            places.push((column, row));
            if places.len() as f64 * ARRIVAL_STEP_M.powi(2) >= ARRIVAL_AREA_M2 {
                return true;
            }
        }
        index += 1;
    }
    false
}
