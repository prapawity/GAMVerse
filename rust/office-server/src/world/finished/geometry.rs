//! Catalogue decisions resolved by the private TypeScript map exporter.
use super::{number, positive};
use office_rules::{Position, collision::Blocker};
use serde_json::Value;
use std::sync::Arc;
const SEAT_CLEARANCE_M: f64 = 0.12;
const SEAT_EDGE_HALF_WIDTH_M: f64 = 0.45;

#[derive(Clone, Debug)]
pub struct Seat {
    pub id: Arc<str>,
    pub prop_id: Arc<str>,
    pub position: Position,
    pub prop: Position,
    pub rotation: f64,
    pub facing: f64,
    pub width: f64,
    pub depth: f64,
    pub local: Position,
    pub bed: bool,
    pub collision_width: f64,
    pub collision_depth: f64,
    pub clearance_m: f64,
}
fn identifier(value: &Value, key: &str) -> Option<Arc<str>> {
    let id = value.get(key)?.as_str()?;
    (!id.is_empty() && id.len() <= crate::protocol::FIELD_STRING_BYTES).then(|| Arc::from(id))
}
fn position(v: &Value, x: &str, z: &str) -> Option<Position> {
    let (x, z) = (number(v, x)?, number(v, z)?);
    (x.abs() <= 100_000. && z.abs() <= 100_000.).then_some(Position { x, z })
}
fn rotation(v: &Value, key: &str) -> Option<f64> {
    number(v, key).filter(|n| (*n as f32).is_finite())
}
impl Seat {
    pub(super) fn parse(v: &Value) -> Option<Self> {
        Some(Self {
            id: identifier(v, "id").filter(|id| id.encode_utf16().count() <= 200)?,
            prop_id: identifier(v, "propId")?,
            position: position(v, "x", "z")?,
            prop: position(v, "propX", "propZ")?,
            rotation: rotation(v, "rotation")?,
            facing: rotation(v, "facing")?,
            width: positive(v, "width")?,
            depth: positive(v, "depth")?,
            local: position(v, "localX", "localZ")?,
            bed: v.get("bed")?.as_bool()?,
            collision_width: positive(v, "collisionWidth")?,
            collision_depth: positive(v, "collisionDepth")?,
            clearance_m: positive(v, "clearanceM")?,
        })
    }
    pub fn approaches(&self) -> [Position; 4] {
        let clearance = self.clearance_m + SEAT_CLEARANCE_M;
        let width = self.collision_width / 2. + clearance;
        let depth = self.collision_depth / 2. + clearance;
        let cos = self.rotation.cos();
        let sin = self.rotation.sin();
        [
            Position { x: self.local.x, z: -depth },
            Position { x: self.local.x, z: depth },
            Position { x: -width, z: self.local.z },
            Position { x: width, z: self.local.z },
        ]
        .map(|p| Position { x: self.prop.x + p.x * cos + p.z * sin, z: self.prop.z - p.x * sin + p.z * cos })
    }
    pub fn offer_center(&self) -> Position {
        let cos = self.rotation.cos();
        let sin = self.rotation.sin();
        Position {
            x: self.prop.x + cos * self.local.x + if self.bed { sin * self.local.z } else { -sin * self.local.z },
            z: self.prop.z + if self.bed { -sin * self.local.x } else { sin * self.local.x } + cos * self.local.z,
        }
    }
    pub fn edge_radius(&self) -> f64 {
        let across = if self.bed || self.width >= self.depth { self.depth } else { self.width };
        SEAT_EDGE_HALF_WIDTH_M + across / 2.
    }
    pub fn edge_distance(&self, at: Position) -> f64 {
        let cos = self.rotation.cos();
        let sin = self.rotation.sin();
        let dx = at.x - self.prop.x;
        let dz = at.z - self.prop.z;
        let x = if self.bed { dx * cos - dz * sin } else { dx * cos + dz * sin };
        let z = if self.bed { dx * sin + dz * cos } else { -dx * sin + dz * cos };
        let use_x = self.bed || self.width >= self.depth;
        let (along, across, anchor, half) = if use_x { (x, z, self.local.x, self.depth / 2.) } else { (z, x, self.local.z, self.width / 2.) };
        office_rules::js_math::hypot(((along - anchor).abs() - SEAT_EDGE_HALF_WIDTH_M).max(0.), (across.abs() - half).max(0.))
    }
}
#[derive(Clone, Debug)]
pub struct Vehicle {
    pub id: Arc<str>,
    pub vehicle_id: Arc<str>,
    pub position: Position,
    pub rotation: f64,
    pub width: f64,
    pub depth: f64,
    pub clearance_m: f64,
    pub collision: bool,
    pub drivable: bool,
}
impl Vehicle {
    pub(super) fn parse(v: &Value) -> Option<Self> {
        Some(Self {
            id: identifier(v, "id")?,
            vehicle_id: identifier(v, "vehicleId")?,
            position: position(v, "x", "z")?,
            rotation: rotation(v, "rotation")?,
            width: positive(v, "width")?,
            depth: positive(v, "depth")?,
            clearance_m: positive(v, "clearanceM")?,
            collision: v.get("collision")?.as_bool()?,
            drivable: v.get("drivable")?.as_bool()?,
        })
    }
    pub fn blocker(&self, at: Position, rotation: f64) -> Option<Blocker> {
        if !self.collision {
            return None;
        }
        let (width, depth) = office_rules::vehicles::footprint(self.width, self.depth, rotation);
        Some(Blocker {
            x: at.x,
            z: at.z,
            width,
            depth,
            player_clearance_radius_m: (self.clearance_m != office_rules::collision::PLAYER_RADIUS_M).then_some(self.clearance_m),
            edge_clearance_m: None,
            vehicle_prop_id: Some(self.id.to_string()),
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    fn seat() -> Value {
        json!({"id":"bench::seat:1","propId":"bench","x":0.,"z":-1.,"propX":0.,"propZ":0.,
            "rotation":std::f64::consts::FRAC_PI_2,"facing":std::f64::consts::PI*1.5,"width":3.,"depth":1.,
            "localX":1.,"localZ":0.,"bed":false,"collisionWidth":3.,"collisionDepth":1.,"clearanceM":0.1})
    }
    #[test]
    fn rotated_seat_approaches_and_offer_edges_keep_reference_transforms() {
        let seat = Seat::parse(&seat()).expect("seat");
        let center = seat.offer_center();
        assert!((center.x).abs() < 1e-12);
        assert!((center.z - 1.).abs() < 1e-12);
        assert_eq!(seat.edge_distance(center), 0.);
        assert!((seat.edge_distance(Position { x: 1.5, z: 1. }) - 1.).abs() < 1e-12);
        let approaches = seat.approaches();
        assert!((approaches[0].x + 0.72).abs() < 1e-12);
        assert!((approaches[0].z + 1.).abs() < 1e-12);
        assert!((approaches[1].x - 0.72).abs() < 1e-12);
        assert!((approaches[2].z - 1.72).abs() < 1e-12);
        assert!((approaches[3].z + 1.72).abs() < 1e-12);
    }
    #[test]
    fn geometry_rejects_invalid_identifiers_and_unpublishable_rotations() {
        for (key, value) in [
            ("id", json!("")),
            ("propId", json!("a".repeat(crate::protocol::FIELD_STRING_BYTES + 1))),
            ("rotation", json!(1e100)),
            ("facing", json!(-1e100)),
            ("collisionWidth", json!(0)),
            ("x", json!(1e100)),
        ] {
            let mut source = seat();
            source[key] = value;
            assert!(Seat::parse(&source).is_none(), "{key}");
        }
    }
}
