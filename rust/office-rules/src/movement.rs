//! `movementDelta` and `movePlayer` of `packages/shared/src`.

use crate::{Position, collision::World, js_math::hypot};

/// What the browser asks for, never a position. `x` and `z` are from -1 to 1.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Intent {
    pub x: f64,
    pub z: f64,
    pub facing_yaw: Option<f64>,
}

/// The displacement before collision; `None` for an idle or invalid intent.
fn displacement(intent: Intent, delta_s: f64, speed_mps: f64) -> Option<Position> {
    let length = hypot(intent.x, intent.z);
    if !length.is_finite() || length == 0.0 {
        return None;
    }
    let scale = length.min(1.0);
    Some(Position { x: (intent.x / length) * scale * speed_mps * delta_s, z: (intent.z / length) * scale * speed_mps * delta_s })
}

pub fn move_player(from: Position, intent: Intent, delta_s: f64, world: &World) -> Position {
    move_player_with_collision(from, intent, delta_s, world).0
}

/// Also report whether any axis step failed collision. A second simulation
/// against a subset of the blockers can only differ after such a rejection.
pub fn move_player_with_collision(from: Position, intent: Intent, delta_s: f64, world: &World) -> (Position, bool) {
    let Some(delta) = displacement(intent, delta_s, world.speed_mps) else { return (from, false) };
    let mut blocked = false;
    let limits = world.limits();
    // Small steps, so that a fast mover cannot pass through a thin wall.
    let steps = (hypot(delta.x, delta.z) / (world.radius_m / 2.0)).ceil().max(1.0);
    let step = Position { x: delta.x / steps, z: delta.z / steps };
    let mut at = from;
    for _ in 0..steps as u32 {
        let sideways = Position { x: (at.x + step.x).min(limits.x).max(-limits.x), z: at.z };
        if world.is_walkable(sideways) {
            at = sideways;
        } else {
            blocked = true;
        }
        let forward = Position { x: at.x, z: (at.z + step.z).min(limits.z).max(-limits.z) };
        if world.is_walkable(forward) {
            at = forward;
        } else {
            blocked = true;
        }
    }
    (at, blocked)
}
