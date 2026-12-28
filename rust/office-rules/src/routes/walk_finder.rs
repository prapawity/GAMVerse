use super::{End, Problem};
use crate::{
    Position,
    collision::World,
    js_math::hypot,
    walk_grid::{STEP_M, WalkGrid},
};
use std::{
    cell::RefCell,
    collections::{HashMap, HashSet},
};
const SAME_PLACE_M: f64 = 0.035;
const LINK_SAMPLE_M: f64 = 0.05;
const LINK_SAME_PLACE_M: f64 = 1e-6;
const LINK_REACHES_STEPS: [i64; 3] = [1, 2, 4];
const OPEN_GROUND_LIMIT_M2: f64 = 100.0;
const CANCELLATION_CHECK_STEPS: usize = 128;
const NEIGHBOURS: [(i64, i64, f64); 8] = [
    (1, 0, 1.0),
    (-1, 0, 1.0),
    (0, 1, 1.0),
    (0, -1, 1.0),
    (1, 1, std::f64::consts::SQRT_2),
    (1, -1, std::f64::consts::SQRT_2),
    (-1, 1, std::f64::consts::SQRT_2),
    (-1, -1, std::f64::consts::SQRT_2),
];
fn distance(a: Position, b: Position) -> f64 {
    hypot(a.x - b.x, a.z - b.z)
}
fn links(grid: &WalkGrid, at: Position, world: &World<'_>) -> Vec<(usize, f64)> {
    for steps in LINK_REACHES_STEPS {
        let mut found = Vec::new();
        for point in grid.around(at, steps) {
            if grid.blocked[point] != 0 {
                continue;
            }
            let to = grid.position(point);
            let metres = distance(to, at);
            if metres < LINK_SAME_PLACE_M {
                return vec![(point, 0.0)];
            }
            let samples = (metres / LINK_SAMPLE_M).ceil() as usize;
            if (1..samples).all(|sample| {
                world.is_walkable(Position {
                    x: at.x + (to.x - at.x) * sample as f64 / samples as f64,
                    z: at.z + (to.z - at.z) * sample as f64 / samples as f64,
                })
            }) {
                found.push((point, metres));
            }
        }
        if !found.is_empty() {
            return found;
        }
    }
    Vec::new()
}
pub(super) fn open_ground(grid: &WalkGrid, at: Position, world: &World<'_>, cancelled: &dyn Fn() -> bool) -> Result<f64, Problem> {
    let mut seen = HashSet::new();
    let mut queue = Vec::new();
    let add = |point: usize, seen: &mut HashSet<usize>, queue: &mut Vec<usize>| {
        if grid.blocked[point] == 0 && seen.insert(point) {
            queue.push(point);
        }
    };
    for (point, _) in links(grid, at, world) {
        add(point, &mut seen, &mut queue);
    }
    let mut index = 0;
    while index < queue.len() && queue.len() < (OPEN_GROUND_LIMIT_M2 / (STEP_M * STEP_M)).ceil() as usize {
        if index % CANCELLATION_CHECK_STEPS == 0 && cancelled() {
            return Err(Problem::Cancelled);
        }
        let point = queue[index];
        let column = point % grid.columns;
        if column > 0 {
            add(point - 1, &mut seen, &mut queue);
        }
        if column < grid.columns - 1 {
            add(point + 1, &mut seen, &mut queue);
        }
        if point >= grid.columns {
            add(point - grid.columns, &mut seen, &mut queue);
        }
        if point + grid.columns < grid.blocked.len() {
            add(point + grid.columns, &mut seen, &mut queue);
        }
        index += 1;
    }
    Ok(queue.len() as f64 * STEP_M * STEP_M)
}
// Exact heap ordering mirrors TypeScript, including equal-key insertion and extraction.
#[derive(Default)]
struct Heap(Vec<(f64, usize)>);
impl Heap {
    fn push(&mut self, key: f64, point: usize) {
        let mut index = self.0.len();
        self.0.push((key, point));
        while index > 0 {
            let parent = (index - 1) >> 1;
            if self.0[parent].0 <= key {
                break;
            }
            self.0[index] = self.0[parent];
            index = parent;
        }
        self.0[index] = (key, point);
    }
    fn pop(&mut self) -> Option<(f64, usize)> {
        let first = *self.0.first()?;
        let last = self.0.pop()?;
        if self.0.is_empty() {
            return Some(first);
        }
        let mut index = 0;
        let mut child = 1;
        while child < self.0.len() {
            if child + 1 < self.0.len() && self.0[child + 1].0 < self.0[child].0 {
                child += 1;
            }
            if last.0 <= self.0[child].0 {
                break;
            }
            self.0[index] = self.0[child];
            index = child;
            child = index * 2 + 1;
        }
        self.0[index] = last;
        Some(first)
    }
}
#[derive(Default)]
struct SearchField {
    seen: Vec<u32>,
    metres: Vec<f64>,
    next: Vec<i64>,
    round: u32,
}
thread_local! {static SEARCH_FIELD: RefCell<SearchField> = RefCell::default();}
#[allow(clippy::too_many_arguments)]
pub(super) fn find_walk(
    grid: &WalkGrid,
    start: Position,
    ends: &[End],
    world: &World<'_>,
    costs: &[u8],
    cancelled: &dyn Fn() -> bool,
) -> Result<Option<(Vec<Position>, usize)>, Problem> {
    SEARCH_FIELD.with(|field| find_with_field(grid, start, ends, world, costs, cancelled, &mut field.borrow_mut()))
}
#[allow(clippy::too_many_arguments)]
fn find_with_field(
    grid: &WalkGrid,
    start: Position,
    ends: &[End],
    world: &World<'_>,
    costs: &[u8],
    cancelled: &dyn Fn() -> bool,
    field: &mut SearchField,
) -> Result<Option<(Vec<Position>, usize)>, Problem> {
    let cost = |p: usize| costs[p].max(1) as f64;
    let Some(nearest) = ends
        .iter()
        .enumerate()
        .min_by(|(_, a), (_, b)| (a.penalty_m + distance(a.at, start)).total_cmp(&(b.penalty_m + distance(b.at, start))))
        .map(|(i, _)| i)
    else {
        return Ok(None);
    };
    let direct = ends[nearest].at;
    if distance(direct, start) < SAME_PLACE_M {
        return Ok(Some((vec![], nearest)));
    }
    if grid.line_free(start, direct, |p| grid.blocked[p] == 0 && cost(p) == 1.0) {
        return Ok(Some((vec![direct], nearest)));
    }
    let start_links: HashMap<_, _> = links(grid, start, world).into_iter().collect();
    if start_links.is_empty() {
        return Ok(None);
    }
    if field.seen.len() < grid.blocked.len() || field.round == u32::MAX {
        *field = SearchField { seen: vec![0; grid.blocked.len()], metres: vec![0.0; grid.blocked.len()], next: vec![0; grid.blocked.len()], round: 0 };
    }
    field.round += 1;
    let SearchField { seen, metres, next, round } = field;
    let round = *round;
    let mut heap = Heap::default();
    let sc = start.x / STEP_M - grid.min_column as f64;
    let sr = start.z / STEP_M - grid.min_row as f64;
    let to_start = |point: usize| {
        let column = point % grid.columns;
        let dx = (column as f64 - sc).abs();
        let dz = (((point - column) / grid.columns) as f64 - sr).abs();
        (dx.max(dz) + (std::f64::consts::SQRT_2 - 1.0) * dx.min(dz)) * STEP_M
    };
    let reach = |point: usize, m: f64, towards: i64, metres: &mut [f64], next: &mut [i64], seen: &mut [u32], heap: &mut Heap| {
        if seen[point] == round && metres[point] <= m {
            return;
        }
        seen[point] = round;
        metres[point] = m;
        next[point] = towards;
        heap.push(m + to_start(point), point);
    };
    for (index, end) in ends.iter().enumerate() {
        if index % CANCELLATION_CHECK_STEPS == 0 && cancelled() {
            return Err(Problem::Cancelled);
        }
        if !world.is_walkable(end.at) {
            continue;
        }
        for (point, link_m) in links(grid, end.at, world) {
            reach(point, end.penalty_m + link_m, -1 - index as i64, metres, next, seen, &mut heap);
        }
    }
    let mut arrival = None;
    let mut arrival_m = f64::INFINITY;
    let mut iterations = 0;
    while heap.0.first().is_some_and(|v| v.0 < arrival_m) {
        iterations += 1;
        if iterations % CANCELLATION_CHECK_STEPS == 0 && cancelled() {
            return Err(Problem::Cancelled);
        }
        let (estimate, point) = heap.pop().unwrap();
        let here = metres[point];
        if estimate > here + to_start(point) {
            continue;
        }
        if let Some(link_m) = start_links.get(&point)
            && here + link_m < arrival_m
        {
            arrival = Some(point);
            arrival_m = here + link_m;
        }
        let column = (point % grid.columns) as i64;
        let row = (point / grid.columns) as i64;
        let own = cost(point);
        for (x, z, steps) in NEIGHBOURS {
            if column + x < 0 || column + x >= grid.columns as i64 || row + z < 0 || row + z >= grid.rows as i64 {
                continue;
            }
            let neighbour = (point as i64 + z * grid.columns as i64 + x) as usize;
            if grid.blocked[neighbour] != 0
                || x != 0 && z != 0 && (grid.blocked[(point as i64 + x) as usize] != 0 || grid.blocked[(point as i64 + z * grid.columns as i64) as usize] != 0)
            {
                continue;
            }
            reach(neighbour, here + steps * STEP_M * own.max(cost(neighbour)), point as i64, metres, next, seen, &mut heap);
        }
    }
    let Some(arrival) = arrival else {
        return Ok(None);
    };
    let mut way = Vec::new();
    let mut point = arrival as i64;
    while point >= 0 {
        way.push(point as usize);
        point = next[point as usize];
    }
    let end_index = (-1 - point) as usize;
    Ok(Some((straighten(grid, start, &way, ends[end_index].at, &cost, cancelled)?, end_index)))
}
fn straighten(
    grid: &WalkGrid,
    start: Position,
    way: &[usize],
    end: Position,
    cost: &impl Fn(usize) -> f64,
    cancelled: &dyn Fn() -> bool,
) -> Result<Vec<Position>, Problem> {
    let mut corners = vec![(start, 0)];
    let mut dear = 0;
    for (index, &point) in way.iter().enumerate() {
        if index % CANCELLATION_CHECK_STEPS == 0 && cancelled() {
            return Err(Problem::Cancelled);
        }
        if cost(point) > 1.0 {
            dear += 1;
        }
        if index == 0 || index + 1 == way.len() || point as i64 - way[index - 1] as i64 != way[index + 1] as i64 - point as i64 {
            corners.push((grid.position(point), dear));
        }
    }
    corners.push((end, dear));
    let mut points = Vec::new();
    let mut from = 0;
    while from < corners.len() - 1 {
        let mut to = corners.len() - 1;
        while to > from + 1 {
            if cancelled() {
                return Err(Problem::Cancelled);
            }
            let may_cross = corners[to].1 - corners[from].1;
            let mut crossed = HashSet::new();
            if grid.line_free(corners[from].0, corners[to].0, |point| {
                grid.blocked[point] == 0
                    && (cost(point) == 1.0 || {
                        crossed.insert(point);
                        crossed.len() <= may_cross
                    })
            }) {
                break;
            }
            to -= 1;
        }
        let next = corners[to].0;
        if distance(next, *points.last().unwrap_or(&start)) >= SAME_PLACE_M {
            points.push(next);
        }
        from = to;
    }
    Ok(points)
}
