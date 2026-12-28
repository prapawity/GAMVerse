//! `makeBlockerGrid`, `overlapsBlocker` and `isPositionWalkable` of `packages/shared/src/index.ts`.

use crate::Position;
use std::collections::HashMap;

/// `PLAYER_RADIUS_M` of `packages/shared/src/playerScale.ts`.
pub const PLAYER_RADIUS_M: f64 = 0.25;
pub const GRID_CELL_M: f64 = 8.0;

#[derive(Clone, Debug, Default, PartialEq)]
pub struct Blocker {
    pub x: f64,
    pub z: f64,
    pub width: f64,
    pub depth: f64,
    pub player_clearance_radius_m: Option<f64>,
    /// For water and cliffs: how close a person may come. Wider movers keep the rest of their width as well.
    pub edge_clearance_m: Option<f64>,
    pub vehicle_prop_id: Option<String>,
}

impl Blocker {
    pub fn clearance_m(&self, radius_m: f64) -> f64 {
        match self.edge_clearance_m {
            Some(edge) => edge + (radius_m - PLAYER_RADIUS_M).max(0.0),
            None => self.player_clearance_radius_m.unwrap_or(radius_m),
        }
    }

    pub fn overlaps(&self, at: Position, radius_m: f64) -> bool {
        let radius = self.clearance_m(radius_m);
        let (half_width, half_depth) = (self.width / 2.0, self.depth / 2.0);
        let closest_x = at.x.min(self.x + half_width).max(self.x - half_width);
        let closest_z = at.z.min(self.z + half_depth).max(self.z - half_depth);
        let (dx, dz) = (at.x - closest_x, at.z - closest_z);
        dx * dx + dz * dz < radius * radius
    }
}

/// Blockers by the cells they lie in. A blocker is found only from a cell it lies in, as in TypeScript: one whose
/// clearance is wider than the mover can be missed from the next cell, and both sides must miss it alike.
#[derive(Clone, Debug, Default)]
pub struct BlockerGrid {
    blockers: Vec<Blocker>,
    cells: HashMap<(i64, i64), Vec<u32>>,
}

fn cell(value: f64) -> i64 {
    (value / GRID_CELL_M).floor() as i64
}

impl BlockerGrid {
    /// Query the cells in the segment bounds. For unusually long ways a
    /// direct wall scan is cheaper and bounds the work by the map size.
    pub fn blocks_way(&self, from: Position, to: Position) -> bool {
        let (x0, x1) = (cell(from.x.min(to.x)), cell(from.x.max(to.x)));
        let (z0, z1) = (cell(from.z.min(to.z)), cell(from.z.max(to.z)));
        let cells = x0.abs_diff(x1).saturating_add(1).saturating_mul(z0.abs_diff(z1).saturating_add(1));
        if cells > self.blockers.len() as u64 {
            return self.blockers.iter().any(|wall| crosses(from, to, wall));
        }
        (x0..=x1).any(|x| {
            (z0..=z1).any(|z| self.cells.get(&(x, z)).is_some_and(|indices| indices.iter().any(|&index| crosses(from, to, &self.blockers[index as usize]))))
        })
    }
    pub fn blockers(&self) -> &[Blocker] {
        &self.blockers
    }

    /// Replace one entry without rebuilding the other cells in a prepared map.
    pub fn replace(&mut self, index: usize, next: Blocker) -> bool {
        let Some(previous) = self.blockers.get_mut(index) else { return false };
        let old = std::mem::replace(previous, next);
        let next = &self.blockers[index];
        let index = index as u32;
        for x in cell(old.x - old.width / 2.)..=cell(old.x + old.width / 2.) {
            for z in cell(old.z - old.depth / 2.)..=cell(old.z + old.depth / 2.) {
                if let Some(indices) = self.cells.get_mut(&(x, z)) {
                    indices.retain(|i| *i != index);
                    if indices.is_empty() {
                        self.cells.remove(&(x, z));
                    }
                }
            }
        }
        for x in cell(next.x - next.width / 2.)..=cell(next.x + next.width / 2.) {
            for z in cell(next.z - next.depth / 2.)..=cell(next.z + next.depth / 2.) {
                self.cells.entry((x, z)).or_default().push(index);
            }
        }
        true
    }

    pub fn new(blockers: Vec<Blocker>) -> Self {
        let mut cells: HashMap<(i64, i64), Vec<u32>> = HashMap::new();
        for (index, blocker) in blockers.iter().enumerate() {
            let (half_width, half_depth) = (blocker.width / 2.0, blocker.depth / 2.0);
            for cell_x in cell(blocker.x - half_width)..=cell(blocker.x + half_width) {
                for cell_z in cell(blocker.z - half_depth)..=cell(blocker.z + half_depth) {
                    cells.entry((cell_x, cell_z)).or_default().push(index as u32);
                }
            }
        }
        Self { blockers, cells }
    }

    fn blocks(&self, at: Position, radius_m: f64, own_vehicle: Option<&str>) -> bool {
        (cell(at.x - radius_m)..=cell(at.x + radius_m)).any(|cell_x| {
            (cell(at.z - radius_m)..=cell(at.z + radius_m)).any(|cell_z| {
                self.cells
                    .get(&(cell_x, cell_z))
                    .is_some_and(|found| found.iter().any(|&index| blocks(&self.blockers[index as usize], at, radius_m, own_vehicle)))
            })
        })
    }
}

fn blocks(blocker: &Blocker, at: Position, radius_m: f64, own_vehicle: Option<&str>) -> bool {
    let own = own_vehicle.is_some() && blocker.vehicle_prop_id.as_deref() == own_vehicle;
    !own && blocker.overlaps(at, radius_m)
}

/// The part of `WorldConfig` that movement reads. The API works out the blockers from the saved map; the catalogue of
/// objects stays in TypeScript.
#[derive(Clone, Copy, Debug)]
pub struct World<'a> {
    pub width: f64,
    pub depth: f64,
    pub radius_m: f64,
    pub speed_mps: f64,
    pub fixed: &'a BlockerGrid,
    /// Vehicles, which move on their own.
    pub moving: Option<&'a BlockerGrid>,
    /// Rooms this person may not enter now.
    pub access: &'a [Blocker],
    /// A vehicle does not run into itself.
    pub own_vehicle: Option<&'a str>,
}

impl World<'_> {
    pub(crate) fn limits(&self) -> Position {
        Position { x: self.width / 2.0 - self.radius_m, z: self.depth / 2.0 - self.radius_m }
    }

    pub fn is_walkable(&self, at: Position) -> bool {
        let limits = self.limits();
        at.x.abs() <= limits.x
            && at.z.abs() <= limits.z
            && !self.fixed.blocks(at, self.radius_m, self.own_vehicle)
            && !self.moving.is_some_and(|grid| grid.blocks(at, self.radius_m, self.own_vehicle))
            && !self.access.iter().any(|blocker| blocks(blocker, at, self.radius_m, self.own_vehicle))
    }
}

fn between(from: f64, to: f64, middle: f64, size: f64) -> (f64, f64) {
    let length = to - from;
    let near = middle - size / 2.0 - from;
    let far = middle + size / 2.0 - from;
    if length == 0.0 {
        if near <= 0.0 && far >= 0.0 { (0.0, 1.0) } else { (1.0, 0.0) }
    } else if length > 0.0 {
        (near / length, far / length)
    } else {
        (far / length, near / length)
    }
}
pub(crate) fn crosses(from: Position, to: Position, wall: &Blocker) -> bool {
    let (west, east) = between(from.x, to.x, wall.x, wall.width);
    let (north, south) = between(from.z, to.z, wall.z, wall.depth);
    west.max(north).max(0.0) <= east.min(south).min(1.0)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn replacing_a_blocker_matches_a_rebuilt_grid_across_old_and_new_cells() {
        let mut blocks =
            vec![Blocker { x: 0., z: 0., width: 3., depth: 2., ..Blocker::default() }, Blocker { x: -15., z: 8., width: 20., depth: 2., ..Blocker::default() }];
        let mut grid = BlockerGrid::new(blocks.clone());
        for step in 0..20 {
            let index = step % 2;
            blocks[index].x += 2.;
            blocks[index].z -= 1.5;
            blocks[index].width = 1. + step as f64;
            assert!(grid.replace(index, blocks[index].clone()));
            assert!(!grid.replace(blocks.len(), Blocker::default()));
            let rebuilt = BlockerGrid::new(blocks.clone());
            for x in -30..30 {
                for z in -25..20 {
                    let at = Position { x: x as f64 / 2., z: z as f64 / 2. };
                    assert_eq!(grid.blocks(at, 0.25, None), rebuilt.blocks(at, 0.25, None));
                    assert_eq!(grid.blocks_way(at, Position { x: -at.x, z: -at.z }), rebuilt.blocks_way(at, Position { x: -at.x, z: -at.z }));
                }
            }
        }
        assert_eq!(grid.blockers(), blocks);
    }
}
