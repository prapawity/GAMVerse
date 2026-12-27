//! `zoneAtWithExitMargin` of `packages/shared/src/zoneMembership.ts`: which voice room a place belongs to.

use crate::{Position, js_math::hypot};

pub const ZONE_EXIT_MARGIN_M: f64 = 0.5;

/// A room or desk with a voice room of its own. Leave the other kinds out before calling.
#[derive(Clone, Debug, PartialEq)]
pub struct VoiceZone {
    pub id: String,
    pub x: f64,
    pub z: f64,
    pub width: f64,
    pub depth: f64,
}

impl VoiceZone {
    fn distance_m(&self, at: Position) -> f64 {
        let outside_x = ((at.x - self.x).abs() - self.width / 2.0).max(0.0);
        let outside_z = ((at.z - self.z).abs() - self.depth / 2.0).max(0.0);
        hypot(outside_x, outside_z)
    }

    fn area(&self) -> f64 {
        self.width * self.depth
    }
}

/// The smallest zone around the place. Somebody just outside the zone they were in still belongs to it.
pub fn zone_at<'a>(at: Position, zones: &'a [VoiceZone], previous_id: Option<&str>) -> Option<&'a VoiceZone> {
    // `min_by` keeps the first of equal zones, like the stable sort in TypeScript.
    let containing = zones.iter().filter(|zone| zone.distance_m(at) == 0.0).min_by(|a, b| a.area().total_cmp(&b.area()));
    let previous = previous_id.and_then(|id| zones.iter().find(|zone| zone.id == id)).filter(|zone| zone.distance_m(at) <= ZONE_EXIT_MARGIN_M);
    match (containing, previous) {
        (Some(inside), Some(before)) if inside.area() < before.area() => Some(inside),
        (_, Some(before)) => Some(before),
        (inside, None) => inside,
    }
}
