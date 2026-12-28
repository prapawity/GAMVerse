use office_rules::{
    Position,
    collision::{Blocker, BlockerGrid, GRID_CELL_M, PLAYER_RADIUS_M, World as RulesWorld},
    zones::VoiceZone,
};
use serde_json::Value;
mod geometry;
pub use geometry::{Seat, Vehicle};

pub(super) const VOICE_EDGE_M: f64 = 1.;
const MAX_FINISHED_ITEMS: usize = 100_000;
// readRoomLayout accepts at most 1,000 m per side. Bound the fine grid as
// well as the coarser collision index before allocating worker scratch space.
const MAX_MAP_SIDE_M: f64 = 1_000.0;
const MAX_GRID_CELLS: f64 = 1_000_000.0;

#[derive(Clone, Debug)]
pub struct FinishedMap {
    pub config_version: u64,
    pub props_version: u64,
    pub desks_version: u64,
    pub width: f64,
    pub depth: f64,
    pub radius_m: f64,
    pub speed_mps: f64,
    pub fixed: BlockerGrid,
    pub ghost: BlockerGrid,
    pub(super) ghost_is_subset: bool,
    pub zones: Vec<VoiceZone>,
    pub(super) zone_owners: std::collections::BTreeMap<String, Option<String>>,
    pub(super) zone_metadata: std::collections::HashMap<String, (String, String)>,
    pub restrooms: Vec<VoiceZone>,
    pub full_volume_m: f64,
    pub farthest_talk_m: f64,
    pub(super) indoor: Vec<super::proximity::Area>,
    pub spawn_points: Vec<Position>,
    pub seats: Vec<Seat>,
    pub vehicles: Vec<Vehicle>,
    pub vehicle_reach_m: f64,
    pub seat_reach_m: f64,
    pub ground: office_rules::ground::Ground,
    pub recovery_zones: Vec<VoiceZone>,
}

pub(super) fn number(value: &Value, key: &str) -> Option<f64> {
    value.get(key)?.as_f64().filter(|n| n.is_finite())
}
fn positive(value: &Value, key: &str) -> Option<f64> {
    number(value, key).filter(|n| *n > 0.0 && *n <= 100_000.0)
}
fn array<'a>(value: &'a Value, key: &str) -> Option<&'a Vec<Value>> {
    value.get(key)?.as_array().filter(|v| v.len() <= MAX_FINISHED_ITEMS)
}
fn optional_number(value: &Value, key: &str) -> Option<Option<f64>> {
    match value.get(key) {
        None => Some(None),
        Some(v) => Some(Some(v.as_f64().filter(|n| n.is_finite() && *n >= 0.0 && *n <= 100_000.0)?)),
    }
}
fn blockers(value: &Value, key: &str) -> Option<BlockerGrid> {
    let mut cells = 0.0;
    let mut result = Vec::new();
    for value in array(value, key)? {
        // A second, immutable copy of a vehicle would block its old location forever.
        if value.get("vehiclePropId").is_some() {
            return None;
        }
        let (x, z) = (number(value, "x")?, number(value, "z")?);
        if x.abs() > 100_000.0 || z.abs() > 100_000.0 {
            return None;
        }
        let (width, depth) = (positive(value, "width")?, positive(value, "depth")?);
        cells += ((width / GRID_CELL_M).ceil() + 2.0) * ((depth / GRID_CELL_M).ceil() + 2.0);
        if cells > MAX_GRID_CELLS {
            return None;
        }
        result.push(Blocker {
            x,
            z,
            width,
            depth,
            player_clearance_radius_m: optional_number(value, "playerClearanceRadius")?,
            edge_clearance_m: optional_number(value, "edgeClearanceM")?,
            vehicle_prop_id: None,
        });
    }
    Some(BlockerGrid::new(result))
}
fn rectangle(v: &Value) -> Option<VoiceZone> {
    let x = number(v, "x")?;
    let z = number(v, "z")?;
    if x.abs() > 100_000. || z.abs() > 100_000. {
        return None;
    }
    Some(VoiceZone { id: v.get("id")?.as_str()?.to_owned(), x, z, width: positive(v, "width")?, depth: positive(v, "depth")? })
}
impl FinishedMap {
    pub fn parse(value: &Value) -> Option<Self> {
        if value.get("version")?.as_u64()? != 2 || value.get("officeId")?.as_str()?.is_empty() {
            return None;
        }
        let dimensions = value.get("dimensions")?;
        let width = positive(dimensions, "width")?;
        let depth = positive(dimensions, "depth")?;
        let radius_m = positive(value, "playerRadius")?;
        let speed_mps = positive(value, "movementSpeed")?;
        if radius_m != PLAYER_RADIUS_M || radius_m * 2.0 >= width.min(depth) || width.max(depth) > MAX_MAP_SIDE_M || speed_mps > 100.0 {
            return None;
        }
        let full_volume_m = positive(value, "voiceFullVolumeRadius")?;
        let farthest_talk_m = positive(value, "proximityRadius")? - VOICE_EDGE_M;
        if farthest_talk_m < full_volume_m {
            return None;
        }
        let mut zone_owners = std::collections::BTreeMap::new();
        let mut zone_metadata = std::collections::HashMap::new();
        let mut zones = Vec::new();
        for v in array(value, "zones")? {
            let zone = rectangle(v)?;
            let kind = v.get("kind")?.as_str()?;
            if !matches!(kind, "private" | "meeting") || zone.id.is_empty() {
                return None;
            }
            zone_owners.insert(zone.id.clone(), v.get("ownerUsername").and_then(Value::as_str).map(str::to_owned));
            zone_metadata.insert(zone.id.clone(), (kind.to_owned(), v.get("name")?.as_str()?.to_owned()));
            zones.push(zone);
        }
        let mut recovery_zones = Vec::new();
        let mut restrooms = Vec::new();
        for v in array(value, "recoveryZones")? {
            let zone = rectangle(v)?;
            if v.get("kind")?.as_str()? == "restroom" {
                restrooms.push(zone.clone());
            }
            recovery_zones.push(zone);
        }
        let spawn_points =
            array(value, "spawnPoints")?.iter().map(|v| Some(Position { x: number(v, "x")?, z: number(v, "z")? })).collect::<Option<Vec<_>>>()?;
        let seats = array(value, "seats")?.iter().map(Seat::parse).collect::<Option<Vec<_>>>()?;
        let vehicles = array(value, "vehicles")?.iter().map(Vehicle::parse).collect::<Option<Vec<_>>>()?;
        // A rotating rectangle never spans more than width + depth on either axis.
        // Bound all dynamic poses before the room allocates its overlay.
        if vehicles.iter().filter(|v| v.collision).map(|v| ((v.width + v.depth) / GRID_CELL_M).ceil() + 2.).map(|side| side * side).sum::<f64>()
            > MAX_GRID_CELLS
        {
            return None;
        }
        if seats.iter().map(|seat| &seat.id).collect::<std::collections::HashSet<_>>().len() != seats.len()
            || vehicles.iter().map(|vehicle| &vehicle.id).collect::<std::collections::HashSet<_>>().len() != vehicles.len()
        {
            return None;
        }
        Some(Self {
            config_version: value.get("configVersion")?.as_u64()?,
            props_version: value.get("propsVersion")?.as_u64()?,
            desks_version: value.get("desksVersion")?.as_u64()?,
            width,
            depth,
            radius_m,
            speed_mps,
            fixed: blockers(value, "blockers")?,
            ghost: blockers(value, "ghostBlockers")?,
            // The exporter puts walls first. Fall back to both simulations for other layouts.
            ghost_is_subset: array(value, "blockers")?.starts_with(array(value, "ghostBlockers")?),
            zones,
            zone_metadata,
            zone_owners,
            restrooms,
            full_volume_m,
            farthest_talk_m,
            indoor: match value.get("indoorVoiceAreas") {
                Some(_) => array(value, "indoorVoiceAreas")?.iter().map(super::proximity::Area::parse).collect::<Option<_>>()?,
                None => vec![],
            },
            spawn_points,
            ground: ground(value.get("ground")?)?,
            recovery_zones,
            seats,
            vehicles,
            vehicle_reach_m: positive(value, "vehicleInteractionReachM")?,
            seat_reach_m: positive(value, "seatOfferReachM")?,
        })
    }
    pub fn rules(&self, ghost: bool, sprint: bool) -> RulesWorld<'_> {
        RulesWorld {
            width: self.width,
            depth: self.depth,
            radius_m: self.radius_m,
            speed_mps: self.speed_mps * 1.5 * if sprint { 2.0 } else { 1.0 },
            fixed: if ghost { &self.ghost } else { &self.fixed },
            moving: None,
            access: &[],
            own_vehicle: None,
        }
    }
}

fn ground(v: &Value) -> Option<office_rules::ground::Ground> {
    use office_rules::ground::{Floor, Ground};
    let mut floors = Vec::new();
    for f in array(v, "floors")? {
        let left = number(f, "left")?;
        let right = number(f, "right")?;
        let top = number(f, "top")?;
        let bottom = number(f, "bottom")?;
        if left >= right || top >= bottom {
            return None;
        }
        floors.push(Floor {
            left,
            right,
            top,
            bottom,
            round: f.get("round")?.as_bool()?,
            rise: if f.get("rise")?.is_null() { None } else { Some(number(f, "rise")?) },
            relief: number(f, "relief")?,
            stand_relief: number(f, "standRelief")?,
            carries: f.get("carries")?.as_bool()?,
            shore: f.get("shore")?.as_bool()?,
            from: number(f, "from")?,
            steps: f.get("steps")?.as_str()?.into(),
            mates: array(f, "mates")?.iter().map(|v| v.as_u64().and_then(|n| usize::try_from(n).ok())).collect::<Option<Vec<_>>>()?,
        });
    }
    if floors.iter().any(|f| f.mates.iter().any(|i| *i >= floors.len())) {
        return None;
    }
    let scale = positive(v, "pixelsPerMetre")?;
    if scale != 32.0 {
        return None;
    }
    Some(Ground { width_px: positive(v, "widthPx")?, depth_px: positive(v, "depthPx")?, pixels_per_metre: scale, floors })
}

#[cfg(test)]
mod geometry_tests {
    use super::*;
    use serde_json::json;
    fn fixture() -> Value {
        serde_json::from_str(include_str!("../../tests/finished-map.json")).expect("fixture")
    }
    #[test]
    fn finished_map_requires_v2_and_unique_bounded_dynamic_geometry() {
        let source = fixture();
        assert!(FinishedMap::parse(&source).is_some());
        for version in [0, 1, 3] {
            let mut old = source.clone();
            old["version"] = json!(version);
            assert!(FinishedMap::parse(&old).is_none());
        }
        let mut shadow = source.clone();
        shadow["blockers"][0]["vehiclePropId"] = json!("horse");
        assert!(FinishedMap::parse(&shadow).is_none());
        let mut repeated = source.clone();
        repeated["seats"].as_array_mut().expect("seats").push(source["seats"][0].clone());
        assert!(FinishedMap::parse(&repeated).is_none());
        let vehicle = json!({"id":"horse","vehicleId":"mount-horse","x":0.,"z":0.,"rotation":0.,"width":0.9,"depth":2.2,
            "clearanceM":0.25,"collision":true,"drivable":true});
        let mut map = source.clone();
        map["vehicles"] = json!([vehicle.clone()]);
        assert!(FinishedMap::parse(&map).is_some());
        map["vehicles"] = json!([vehicle.clone(), vehicle.clone()]);
        assert!(FinishedMap::parse(&map).is_none());
        map["vehicles"] = json!([vehicle]);
        for (key, value) in [("width", json!(100_000)), ("rotation", json!(1e100)), ("vehicleId", json!(""))] {
            let mut invalid = map.clone();
            invalid["vehicles"][0][key] = value;
            assert!(FinishedMap::parse(&invalid).is_none(), "{key}");
        }
    }
}
