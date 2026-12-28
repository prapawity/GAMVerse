//! A tick can cross several corners. Each individual displacement still uses
//! the authoritative movement rule, including for a double-click ride.
use super::{Person, TICK_INTERVAL_MS};
use office_rules::{
    Position,
    collision::World,
    facing::facing,
    js_math::hypot,
    movement::{Intent, move_player},
};

const CORNER_REACHED_M: f64 = 0.035;
const HELD_UP_SHARE: f64 = 0.01;
const TIME_REST_S: f64 = 1e-6;
const HELD_UP_TICKS: u8 = 12;
const SAMPLE_SPACING_M: f64 = 0.2;
// At most 64 more walkability probes on the room thread, even across a town.
const MAX_REJOIN_M: f64 = 64. * SAMPLE_SPACING_M;

pub(super) fn distance(a: Position, b: Position) -> f64 {
    hypot(a.x - b.x, a.z - b.z)
}

pub(super) enum Rejoin {
    Clear(f64),
    Blocked,
    TooFar,
}

// The worker checks the full route. A walker who moved before delivery only
// needs a new link to the first point on that same immutable map.
pub(super) fn rejoin(start: Position, at: Position, points: &mut Vec<Position>, length: f64, rules: &World) -> Rejoin {
    let Some(&first) = points.first() else { return Rejoin::Clear(0.) };
    let original = distance(start, first);
    let mut join = first;
    if distance(at, first) > MAX_REJOIN_M {
        // Project onto the checked segment and aim ahead of the walker
        // using half the remaining budget. Keep the 20 cm sample spacing.
        if original == 0. {
            return Rejoin::TooFar;
        }
        let (dx, dz) = ((first.x - start.x) / original, (first.z - start.z) / original);
        let along = ((at.x - start.x) * dx + (at.z - start.z) * dz).clamp(0., original);
        let nearest = Position { x: start.x + dx * along, z: start.z + dz * along };
        let ahead = (MAX_REJOIN_M - distance(at, nearest)) / 2.;
        if ahead < 0. {
            return Rejoin::TooFar;
        }
        join = Position { x: nearest.x + dx * ahead, z: nearest.z + dz * ahead };
    }
    let Some(link) = walkable_length(at, &[join], rules, &|| false) else { return Rejoin::Blocked };
    if join != first {
        points.insert(0, join);
    }
    Rejoin::Clear(length - original + link + distance(join, first))
}

pub(super) fn walkable_length(mut from: Position, points: &[Position], rules: &World, cancelled: &dyn Fn() -> bool) -> Option<f64> {
    let mut length = 0.;
    for &to in points {
        let metres = distance(from, to);
        length += metres;
        let samples = (metres / SAMPLE_SPACING_M).ceil().max(1.) as usize;
        for i in 1..=samples {
            let t = i as f64 / samples as f64;
            if cancelled() || !rules.is_walkable(Position { x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t }) {
                return None;
            }
        }
        from = to;
    }
    Some(length)
}

pub(super) struct Walk {
    points: Vec<Position>,
    index: usize,
    stalled: u8,
    pub revision: u64,
    pub static_changed: bool,
}
pub(super) enum Step {
    Walking,
    Arrived,
    HeldUp,
}

impl Walk {
    pub fn new(points: Vec<Position>, revision: u64) -> Self {
        Self { points, index: 0, stalled: 0, revision, static_changed: false }
    }

    pub fn remaining(&self) -> &[Position] {
        &self.points[self.index..]
    }
    pub fn advance(&mut self, player: &mut Person, rules: World) -> Step {
        player.moving = true;
        let mut left = TICK_INTERVAL_MS as f64 / 1000.;
        while let Some(&to) = self.points.get(self.index) {
            let from = player.position;
            let metres = distance(from, to);
            if metres < CORNER_REACHED_M {
                self.index += 1;
                continue;
            }
            if left < TIME_REST_S {
                self.stalled = 0;
                return Step::Walking;
            }
            let intent = Intent { x: (to.x - from.x) / metres, z: (to.z - from.z) / metres, facing_yaw: None };
            let time = left.min(metres / rules.speed_mps);
            player.position = move_player(from, intent, time, &rules);
            player.sitting = None;
            player.rotation = facing(intent, false, player.mount.driving(), player.rotation);
            left -= time;
            if distance(from, player.position) < time * rules.speed_mps * HELD_UP_SHARE {
                self.stalled += 1;
                return if self.stalled >= HELD_UP_TICKS { Step::HeldUp } else { Step::Walking };
            }
        }
        Step::Arrived
    }
}
