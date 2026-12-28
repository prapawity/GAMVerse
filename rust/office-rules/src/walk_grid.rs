//! Fine walk grid and conservative straight-line checks from shared/walkGrid.ts.
use crate::{
    Position,
    collision::{Blocker, World},
    js_math::hypot,
};
pub const STEP_M: f64 = 0.25;
const MARGIN_M: f64 = 0.04;
const MARGIN_RESERVE_M: f64 = 0.002;
const CROSSING_TOLERANCE: f64 = 1e-9;
#[derive(Clone, Debug)]
pub struct WalkGrid {
    pub columns: usize,
    pub rows: usize,
    pub min_column: i64,
    pub min_row: i64,
    pub blocked: Vec<u8>,
}
impl WalkGrid {
    pub fn build(world: &World<'_>, cancelled: &dyn Fn() -> bool) -> Option<Self> {
        if cancelled() {
            return None;
        }
        let min_column = -(world.width / 2.0 / STEP_M).floor() as i64;
        let min_row = -(world.depth / 2.0 / STEP_M).floor() as i64;
        let columns = (1 - 2 * min_column) as usize;
        let rows = (1 - 2 * min_row) as usize;
        let mut grid = Self { columns, rows, min_column, min_row, blocked: vec![0; columns * rows] };
        let edge_columns = ((world.radius_m - (world.width / 2.0 + min_column as f64 * STEP_M)) / STEP_M - 1e-9).ceil() as usize;
        let edge_rows = ((world.radius_m - (world.depth / 2.0 + min_row as f64 * STEP_M)) / STEP_M - 1e-9).ceil() as usize;
        for row in 0..rows {
            let line = &mut grid.blocked[row * columns..(row + 1) * columns];
            if row < edge_rows || row >= rows.saturating_sub(edge_rows) {
                line.fill(1);
            } else {
                line[..edge_columns.min(columns)].fill(1);
                line[columns.saturating_sub(edge_columns)..].fill(1);
            }
        }
        grid.block(world.fixed.blockers(), world.radius_m, None, cancelled)?;
        Some(grid)
    }
    pub(crate) fn block(&mut self, blockers: &[Blocker], radius_m: f64, own: Option<&str>, cancelled: &dyn Fn() -> bool) -> Option<()> {
        for blocker in blockers {
            if own.is_some() && blocker.vehicle_prop_id.as_deref() == own {
                continue;
            }
            let clearance = blocker.clearance_m(radius_m);
            let margin = MARGIN_M.max(hypot(clearance, STEP_M / 2.0) - clearance + MARGIN_RESERVE_M);
            let reach = clearance + margin;
            let first_column = (((blocker.x - blocker.width / 2.0 - reach) / STEP_M).ceil() as i64 - self.min_column).max(0);
            let last_column = (((blocker.x + blocker.width / 2.0 + reach) / STEP_M).floor() as i64 - self.min_column).min(self.columns as i64 - 1);
            let first_row = (((blocker.z - blocker.depth / 2.0 - reach) / STEP_M).ceil() as i64 - self.min_row).max(0);
            let last_row = (((blocker.z + blocker.depth / 2.0 + reach) / STEP_M).floor() as i64 - self.min_row).min(self.rows as i64 - 1);
            for row in first_row..=last_row {
                if cancelled() {
                    return None;
                }
                for column in first_column..=last_column {
                    let point = row as usize * self.columns + column as usize;
                    let at = self.position(point);
                    let dx = at.x - at.x.min(blocker.x + blocker.width / 2.0).max(blocker.x - blocker.width / 2.0);
                    let dz = at.z - at.z.min(blocker.z + blocker.depth / 2.0).max(blocker.z - blocker.depth / 2.0);
                    if dx * dx + dz * dz < reach * reach {
                        self.blocked[point] = 1;
                    }
                }
            }
        }
        Some(())
    }
    pub fn position(&self, point: usize) -> Position {
        let column = point % self.columns;
        Position { x: (column as i64 + self.min_column) as f64 * STEP_M, z: ((point - column) / self.columns) as f64 * STEP_M + self.min_row as f64 * STEP_M }
    }
    pub fn around(&self, at: Position, steps: i64) -> impl Iterator<Item = usize> + '_ {
        let column = (at.x / STEP_M + 0.5).floor() as i64 - self.min_column;
        let row = (at.z / STEP_M + 0.5).floor() as i64 - self.min_row;
        ((row - steps).max(0)..=(row + steps).min(self.rows as i64 - 1))
            .flat_map(move |z| ((column - steps).max(0)..=(column + steps).min(self.columns as i64 - 1)).map(move |x| z as usize * self.columns + x as usize))
    }
    pub fn line_free(&self, from: Position, to: Position, mut free: impl FnMut(usize) -> bool) -> bool {
        let sx = from.x / STEP_M - self.min_column as f64;
        let sz = from.z / STEP_M - self.min_row as f64;
        let ex = to.x / STEP_M - self.min_column as f64;
        let ez = to.z / STEP_M - self.min_row as f64;
        if sx.min(ex).min(sz).min(ez) < 0.0 || sx.max(ex) > (self.columns - 1) as f64 || sz.max(ez) > (self.rows - 1) as f64 {
            return false;
        }
        let mut square = |x: f64, z: f64| {
            let left = x.floor() as usize;
            let right = x.ceil() as usize;
            let top = z.floor() as usize;
            let bottom = z.ceil() as usize;
            free(top * self.columns + left) && free(top * self.columns + right) && free(bottom * self.columns + left) && free(bottom * self.columns + right)
        };
        let dx = ex - sx;
        let dz = ez - sz;
        let mut done = 0.0;
        while done < 1.0 {
            let next = 1.0_f64.min(crossing(sx + dx * done, dx, done)).min(crossing(sz + dz * done, dz, done));
            let middle = (done + next) / 2.0;
            if !square(sx + dx * middle, sz + dz * middle) {
                return false;
            }
            done = next;
        }
        square(sx, sz) && square(ex, ez)
    }
}
fn crossing(value: f64, delta: f64, done: f64) -> f64 {
    if delta == 0.0 {
        return 1.0;
    }
    let whole = if delta > 0.0 { (value + CROSSING_TOLERANCE).floor() + 1.0 } else { (value - CROSSING_TOLERANCE).ceil() - 1.0 };
    done + (whole - value) / delta
}
