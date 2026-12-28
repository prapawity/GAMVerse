//! Resolved vehicle collision and directional exits from the TypeScript reference.
use crate::{
    Position,
    collision::{BlockerGrid, World},
};
const EXIT_CLEARANCE_M: f64 = 0.12;
const EXIT_EXTRA_OFFSETS_M: [f64; 4] = [0., 0.45, 0.9, 1.35];

pub fn footprint(width: f64, depth: f64, rotation: f64) -> (f64, f64) {
    let cos = rotation.cos().abs();
    let sin = rotation.sin().abs();
    (width * cos + depth * sin, depth * cos + width * sin)
}

/// Returns None when the caller must use the room's ordinary accessible spawn search.
pub fn exit_position(position: Position, footprint: Option<(f64, f64)>, world: &World<'_>, walls: &BlockerGrid) -> Option<Position> {
    let Some((width, depth)) = footprint else { return world.is_walkable(position).then_some(position) };
    let clearance = world.radius_m + EXIT_CLEARANCE_M;
    for extra in EXIT_EXTRA_OFFSETS_M {
        let horizontal = width / 2. + clearance + extra;
        let vertical = depth / 2. + clearance + extra;
        for at in [
            Position { x: position.x + horizontal, z: position.z },
            Position { x: position.x - horizontal, z: position.z },
            Position { x: position.x, z: position.z + vertical },
            Position { x: position.x, z: position.z - vertical },
        ] {
            if world.is_walkable(at) && !walls.blocks_way(position, at) {
                return Some(at);
            }
        }
    }
    None
}
