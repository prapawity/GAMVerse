//! Journey destination choice and route search, matching journeySearch.ts and walkFinder.ts.
mod walk_finder;
use crate::{
    Position,
    collision::{Blocker, BlockerGrid, World, crosses},
    js_math::hypot,
    walk_grid::{STEP_M, WalkGrid},
    zones::{VoiceZone, zone_at},
};
use std::borrow::Cow;
pub const PERSON_SPACING_M: f64 = 0.9;
const TALK_DISTANCE_M: f64 = 1.5;
const TALK_DISTANCE_MIN_M: f64 = 1.2;
const ALREADY_BESIDE_M: f64 = 2.5;
const PLACE_REACH_M: f64 = 3.0;
const PLACE_REACH_MAX_M: f64 = 8.0;
const ROOM_EDGE_M: f64 = 0.35;
const TIGHT_ROOM_EDGE_M: f64 = 0.05;
const BED_PENALTY_M: f64 = 20.;
const SECOND_CHOICE_PENALTY_M: f64 = 40.;
const TALK_PENALTY_PER_M: f64 = 4.0;
const PLACE_PENALTY_PER_M: f64 = 4.0;
const LESS_GOOD_SPOT_PENALTY_M: f64 = 10.0;
const FOREIGN_ROOM_COST: u8 = 10;
const SHUT_IN_BELOW_M2: f64 = 100.0;
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Goal {
    Place(Position),
    Beside(Position),
    /// A legacy seat reference passed the room check but matched no canonical approach.
    UnmatchedSeat,
    Seat {
        prop: Position,
        approaches: [Position; 4],
        occupied: bool,
    },
    Restroom,
    Room(usize),
    Desk(usize),
}
#[derive(Clone, Debug, PartialEq)]
pub struct Route {
    pub points: Vec<Position>,
    pub destination: Position,
    pub seat: Option<usize>,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Problem {
    Outside,
    NoSpace,
    SeatTaken,
    ShutIn,
    NoWay,
    Cancelled,
}
impl Problem {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Outside => "outside",
            Self::SeatTaken => "seat-taken",
            Self::NoSpace => "no-space",
            Self::ShutIn => "shut-in",
            Self::NoWay => "no-way",
            Self::Cancelled => "busy",
        }
    }
}
#[derive(Clone, Copy)]
struct End {
    seat: Option<usize>,
    at: Position,
    penalty_m: f64,
}
#[derive(Clone, Debug)]
pub struct RouteMap {
    pub grid: WalkGrid,
    costs: Vec<u8>,
    zones: Vec<VoiceZone>,
    restrooms: Vec<VoiceZone>,
    room_seats: Vec<RoomSeat>,
}
#[derive(Clone, Debug)]
pub struct RoomSeat {
    pub index: usize,
    pub prop: Position,
    pub approaches: [Position; 4],
    pub bed: bool,
}
fn distance(a: Position, b: Position) -> f64 {
    hypot(a.x - b.x, a.z - b.z)
}
fn inside(at: Position, zone: &VoiceZone, inset: f64) -> bool {
    (at.x - zone.x).abs() <= zone.width / 2.0 - inset && (at.z - zone.z).abs() <= zone.depth / 2.0 - inset
}
fn fill(grid: &WalkGrid, costs: &mut [u8], zone: &VoiceZone, value: u8) {
    let first_column = (((zone.x - zone.width / 2.0) / STEP_M).ceil() as i64 - grid.min_column).max(0);
    let last_column = (((zone.x + zone.width / 2.0) / STEP_M).floor() as i64 - grid.min_column).min(grid.columns as i64 - 1);
    let first_row = (((zone.z - zone.depth / 2.0) / STEP_M).ceil() as i64 - grid.min_row).max(0);
    let last_row = (((zone.z + zone.depth / 2.0) / STEP_M).floor() as i64 - grid.min_row).min(grid.rows as i64 - 1);
    if last_column < first_column {
        return;
    }
    for row in first_row..=last_row {
        let start = row as usize * grid.columns;
        costs[start + first_column as usize..=start + last_column as usize].fill(value);
    }
}
impl RouteMap {
    pub fn build(world: &World<'_>, zones: &[VoiceZone], restrooms: &[VoiceZone], cancelled: &dyn Fn() -> bool) -> Option<Self> {
        let grid = WalkGrid::build(world, cancelled)?;
        let mut costs = vec![0; grid.blocked.len()];
        for zone in zones.iter().chain(restrooms) {
            if cancelled() {
                return None;
            }
            fill(&grid, &mut costs, zone, FOREIGN_ROOM_COST);
        }
        Some(Self { grid, costs, zones: zones.to_vec(), restrooms: restrooms.to_vec(), room_seats: vec![] })
    }
    pub fn with_room_seats(mut self, seats: Vec<RoomSeat>) -> Self {
        self.room_seats = seats;
        self
    }
    #[allow(clippy::too_many_arguments)]
    pub fn search(
        &self,
        world: &World<'_>,
        walls: &BlockerGrid,
        start: Position,
        goal: Goal,
        taken: &[Position],
        full_volume_m: f64,
        farthest_talk_m: f64,
        cancelled: &dyn Fn() -> bool,
    ) -> Result<Route, Problem> {
        self.search_with_seats(world, walls, start, goal, taken, &[], full_volume_m, farthest_talk_m, cancelled)
    }
    #[allow(clippy::too_many_arguments)]
    pub fn search_with_seats(
        &self,
        world: &World<'_>,
        walls: &BlockerGrid,
        start: Position,
        goal: Goal,
        taken: &[Position],
        occupied_seats: &[usize],
        full_volume_m: f64,
        farthest_talk_m: f64,
        cancelled: &dyn Fn() -> bool,
    ) -> Result<Route, Problem> {
        if cancelled() {
            return Err(Problem::Cancelled);
        }
        if matches!(goal, Goal::Seat { occupied: true, .. }) {
            return Err(Problem::SeatTaken);
        }
        if let Goal::Place(at) = goal
            && (at.x.abs() > world.width / 2.0 || at.z.abs() > world.depth / 2.0)
        {
            return Err(Problem::Outside);
        }
        let mut overlay;
        let grid = if world.moving.is_some() || !world.access.is_empty() {
            overlay = self.grid.clone();
            if let Some(moving) = world.moving {
                overlay.block(moving.blockers(), world.radius_m, world.own_vehicle, cancelled).ok_or(Problem::Cancelled)?;
            }
            overlay.block(world.access, world.radius_m, None, cancelled).ok_or(Problem::Cancelled)?;
            &overlay
        } else {
            &self.grid
        };
        let goal_room = match goal {
            Goal::Place(at) | Goal::Beside(at) | Goal::Seat { prop: at, .. } => zone_at(at, &self.zones, None),
            Goal::Room(index) | Goal::Desk(index) => self.zones.get(index),
            Goal::Restroom | Goal::UnmatchedSeat => None,
        };
        let ends = match goal {
            Goal::Place(at) => self.place_ends(grid, world, walls, at, taken, cancelled),
            Goal::Beside(at) => self.beside_ends(grid, walls, start, at, taken, full_volume_m, farthest_talk_m, cancelled),
            // The seat is explicit, so all four sides have the same penalty.
            // Only actual occupants count, not walkers reserving nearby floor.
            Goal::Seat { approaches, .. } => approaches
                .into_iter()
                .filter(|&at| goal_room.is_none_or(|room| inside(at, room, crate::collision::PLAYER_RADIUS_M)) && world.is_walkable(at))
                .map(|at| End { seat: None, at, penalty_m: 0.0 })
                .collect(),
            Goal::UnmatchedSeat => Vec::new(),
            Goal::Room(index) | Goal::Desk(index) => self.zones.get(index).map_or_else(Vec::new, |room| {
                let center = Position { x: room.x, z: room.z };
                let mut ends: Vec<_> = self
                    .free_points(grid, center, hypot(room.width, room.depth) / 2., taken, Some(room), TIGHT_ROOM_EDGE_M, cancelled)
                    .into_iter()
                    .map(|at| End {
                        seat: None,
                        at,
                        penalty_m: distance(at, center) * 2.
                            + if inside(at, room, ROOM_EDGE_M) { 0. } else { LESS_GOOD_SPOT_PENALTY_M }
                            + if matches!(goal, Goal::Desk(_)) { SECOND_CHOICE_PENALTY_M } else { 0. },
                    })
                    .collect();
                for seat in self.room_seats.iter().filter(|s| inside(s.prop, room, 0.) && !occupied_seats.contains(&s.index)) {
                    let penalty_m = distance(seat.prop, center)
                        + if seat.bed { BED_PENALTY_M } else { 0. }
                        + if matches!(goal, Goal::Room(_)) { SECOND_CHOICE_PENALTY_M } else { 0. };
                    ends.extend(
                        seat.approaches.into_iter().filter(|&at| inside(at, room, crate::collision::PLAYER_RADIUS_M) && world.is_walkable(at)).map(|at| End {
                            at,
                            penalty_m,
                            seat: Some(seat.index),
                        }),
                    );
                }
                ends
            }),
            Goal::Restroom => self
                .restrooms
                .iter()
                .flat_map(|room| {
                    self.free_points(
                        grid,
                        Position { x: room.x, z: room.z },
                        hypot(room.width, room.depth) / 2.0,
                        taken,
                        Some(room),
                        TIGHT_ROOM_EDGE_M,
                        cancelled,
                    )
                    .into_iter()
                    .map(|at| End { seat: None, at, penalty_m: 0.0 })
                })
                .collect(),
        };
        if cancelled() {
            return Err(Problem::Cancelled);
        }
        if ends.is_empty() {
            return Err(Problem::NoSpace);
        }
        let mut costs = Cow::Borrowed(self.costs.as_slice());
        if goal == Goal::Restroom {
            for room in &self.restrooms {
                if cancelled() {
                    return Err(Problem::Cancelled);
                }
                fill(grid, costs.to_mut(), room, 0);
            }
        }
        for room in [zone_at(start, &self.zones, None), goal_room].into_iter().flatten() {
            fill(grid, costs.to_mut(), room, 0);
        }
        // Connectivity only distinguishes the reasons for a failed search.
        match walk_finder::find_walk(grid, start, &ends, world, &costs, cancelled)? {
            Some((points, index)) => Ok(Route { points, destination: ends[index].at, seat: ends[index].seat }),
            None => Err(if walk_finder::open_ground(grid, start, world, cancelled)? < SHUT_IN_BELOW_M2 { Problem::ShutIn } else { Problem::NoWay }),
        }
    }
    #[allow(clippy::too_many_arguments)]
    fn free_points(
        &self,
        grid: &WalkGrid,
        around: Position,
        reach: f64,
        taken: &[Position],
        room: Option<&VoiceZone>,
        edge: f64,
        cancelled: &dyn Fn() -> bool,
    ) -> Vec<Position> {
        let near: Vec<_> = taken.iter().filter(|&&person| distance(person, around) < reach + PERSON_SPACING_M).collect();
        let other_rooms: Vec<_> = if room.is_some() { vec![] } else { self.zones.iter().filter(|zone| inside(around, zone, -reach)).collect() };
        grid.around(around, (reach / STEP_M).ceil() as i64)
            .take_while(|_| !cancelled())
            .filter(|&p| grid.blocked[p] == 0)
            .map(|p| grid.position(p))
            .filter(|&at| {
                distance(at, around) <= reach
                    && room.map_or_else(|| !other_rooms.iter().any(|zone| inside(at, zone, 0.0)), |zone| inside(at, zone, edge))
                    && near.iter().all(|&&other| distance(other, at) >= PERSON_SPACING_M)
            })
            .collect()
    }
    #[allow(clippy::too_many_arguments)]
    fn place_ends(&self, grid: &WalkGrid, world: &World<'_>, walls: &BlockerGrid, at: Position, taken: &[Position], cancelled: &dyn Fn() -> bool) -> Vec<End> {
        let room = zone_at(at, &self.zones, None);
        if world.is_walkable(at) && taken.iter().all(|&person| distance(person, at) >= PERSON_SPACING_M) {
            return vec![End { seat: None, at, penalty_m: 0.0 }];
        }
        let walls: Vec<_> = walls.blockers().iter().filter(|wall| near_wall(at, PLACE_REACH_MAX_M, wall) && !crosses(at, at, wall)).collect();
        for reach in [PLACE_REACH_M, PLACE_REACH_MAX_M] {
            let points: Vec<_> = self
                .free_points(grid, at, reach, taken, room, 0.0, cancelled)
                .into_iter()
                .filter(|&p| room.is_some() || !walls.iter().any(|wall| crosses(at, p, wall)))
                .map(|point| End { seat: None, at: point, penalty_m: distance(point, at) * PLACE_PENALTY_PER_M })
                .collect();
            if !points.is_empty() {
                return points;
            }
        }
        vec![]
    }
    #[allow(clippy::too_many_arguments)]
    fn beside_ends(
        &self,
        grid: &WalkGrid,
        walls: &BlockerGrid,
        start: Position,
        person: Position,
        taken: &[Position],
        talk: f64,
        farthest: f64,
        cancelled: &dyn Fn() -> bool,
    ) -> Vec<End> {
        let room = zone_at(person, &self.zones, None);
        let reaches = room.map_or([talk, farthest], |zone| [hypot(zone.width, zone.depth); 2]);
        let walls: Vec<_> = if room.is_some() { vec![] } else { walls.blockers().iter().filter(|wall| near_wall(person, reaches[1], wall)).collect() };
        let apart = distance(start, person);
        if (PERSON_SPACING_M..=ALREADY_BESIDE_M).contains(&apart)
            && zone_at(start, &self.zones, None).map(|r| &r.id) == room.map(|r| &r.id)
            && !walls.iter().any(|wall| crosses(person, start, wall))
        {
            return vec![End { seat: None, at: start, penalty_m: 0.0 }];
        }
        for reach in reaches {
            let ends: Vec<_> = self
                .free_points(grid, person, reach, taken, room, if room.is_some() { TIGHT_ROOM_EDGE_M } else { ROOM_EDGE_M }, cancelled)
                .into_iter()
                .filter(|&point| !walls.iter().any(|wall| crosses(person, point, wall)))
                .map(|point| {
                    let apart = distance(point, person);
                    let edge = room.is_some_and(|r| !inside(point, r, ROOM_EDGE_M));
                    End {
                        seat: None,
                        at: point,
                        penalty_m: (apart - TALK_DISTANCE_M).abs() * TALK_PENALTY_PER_M
                            + if apart < TALK_DISTANCE_MIN_M { LESS_GOOD_SPOT_PENALTY_M } else { 0.0 }
                            + if edge { 2.0 * LESS_GOOD_SPOT_PENALTY_M } else { 0.0 },
                    }
                })
                .collect();
            if room.is_some() || !ends.is_empty() {
                return ends;
            }
        }
        vec![]
    }
}
fn near_wall(at: Position, reach: f64, wall: &Blocker) -> bool {
    (wall.x - at.x).abs() <= wall.width / 2.0 + reach && (wall.z - at.z).abs() <= wall.depth / 2.0 + reach
}
