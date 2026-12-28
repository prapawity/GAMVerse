//! The exporter has already resolved catalogue interactions and terrain.
//! Compare the two browser projections on a blocking worker, never on a tick.
use super::*;
use std::collections::{BTreeMap, BTreeSet};

const LINE_PATCH_LIMIT_BYTES: usize = 16 * 1024;
const MAX_PATCH_CHANGES: usize = 400;
const PROP_FIELDS: &[&str] = &["asset", "x", "z", "rotation", "width", "depth", "collision", "elevation"];
const STRUCTURE: &[(&str, &[&str])] = &[
    ("zones", &["kind", "x", "z", "width", "depth"]),
    ("walls", &["axis", "x", "z", "length", "thickness", "height", "color", "asset"]),
    ("doors", &["wallId", "offset", "width", "kind", "leaves", "asset"]),
    ("roadways", &["x", "z", "width", "depth", "kind"]),
];

#[derive(Default)]
pub(super) struct Features {
    seats: BTreeSet<String>,
    vehicles: BTreeSet<String>,
    walls: Vec<u8>,
}
impl Features {
    pub(super) fn read(v: &Value) -> Option<Self> {
        let ids = |key: &str, field: &str| v[key].as_array()?.iter().map(|p| Some(p[field].as_str()?.to_owned())).collect::<Option<BTreeSet<_>>>();
        // Ghost blockers contain the finished terrain after the static walls.
        Some(Self { seats: ids("seats", "propId")?, vehicles: ids("vehicles", "id")?, walls: serde_json::to_vec(&v["ghostBlockers"]).ok()? })
    }
    fn navigation(&self, id: &str, prop: &Value) -> bool {
        prop["collision"] == true
            || self.seats.contains(id)
            || self.vehicles.contains(id)
            || prop["asset"].as_str().is_some_and(|asset| WALL_ASSETS.contains(asset))
    }
}
static WALL_ASSETS: std::sync::LazyLock<BTreeSet<&str>> = std::sync::LazyLock::new(|| include_str!("wall-assets.txt").lines().collect());

#[derive(Debug, Default)]
pub struct Impact {
    pub changed_props: usize,
    pub geometry: bool,
    pub navigation: bool,
    pub seats: bool,
    pub voice_changed: bool,
    pub affected: BTreeSet<String>,
}
pub struct Delivery {
    pub impact: Impact,
    pub patch: Option<(Bytes, bool)>,
}
impl Delivery {
    pub fn frame<'a>(&'a self, map: &'a PublicMap, http: bool) -> &'a Bytes {
        match &self.patch {
            Some((bytes, small)) if !http || *small => bytes,
            _ if http => &map.revision,
            _ => &map.event,
        }
    }
}
type Items<'a> = BTreeMap<&'a str, &'a Value>;
fn index(items: &[Value]) -> Option<Items<'_>> {
    let mut result = Items::new();
    for item in items {
        if result.insert(item["id"].as_str()?, item).is_some() {
            return None;
        }
    }
    Some(result)
}
// The browser and simulation must agree about the identity, ownership
// and extent of every room. Check the exporter boundary before caching it.
pub(super) fn consistent(v: &Value) -> Option<()> {
    let layout = &v["map"]["config"]["layout"];
    let zones = layout["zones"].as_array()?;
    index(zones)?;
    let mut voice = v["zones"].as_array()?.iter();
    for zone in zones.iter().filter(|z| matches!(z["kind"].as_str(), Some("meeting" | "private"))) {
        if !same(zone, voice.next()?, &["id", "kind", "name", "x", "z", "width", "depth", "ownerUsername"]) {
            return None;
        }
    }
    if voice.next().is_some() {
        return None;
    }
    let props = index(layout["props"].as_array()?)?;
    for vehicle in v["vehicles"].as_array()? {
        let prop = props.get(vehicle["id"].as_str()?)?;
        if !same(prop, vehicle, &["x", "z", "rotation"]) {
            return None;
        }
    }
    for seat in v["seats"].as_array()? {
        let prop = props.get(seat["propId"].as_str()?)?;
        if prop["x"] != seat["propX"] || prop["z"] != seat["propZ"] || prop["rotation"] != seat["rotation"] {
            return None;
        }
    }
    Some(())
}

fn same(left: &Value, right: &Value, fields: &[&str]) -> bool {
    fields.iter().all(|k| left[*k] == right[*k])
}
fn owner<'a>(item: Option<&&'a Value>) -> Option<&'a str> {
    let z = item?;
    (z["kind"] == "private").then(|| z["ownerUsername"].as_str()).flatten()
}
fn compare(before: &Value, after: &Value, old: &Features, new: &Features) -> Option<Impact> {
    let mut impact = Impact {
        geometry: before["dimensions"] != after["dimensions"]
            || before["spawnPoint"] != after["spawnPoint"]
            || ((before["floors"] != after["floors"] || before["ground"] != after["ground"]) && old.walls != new.walls),
        ..Default::default()
    };
    for &(field, keys) in STRUCTURE {
        let a = index(before[field].as_array().map_or(&[], Vec::as_slice))?;
        let b = index(after[field].as_array().map_or(&[], Vec::as_slice))?;
        impact.navigation |= a != b;
        impact.geometry |= a.len() != b.len() || a.iter().any(|(k, v)| b.get(k).is_none_or(|next| !same(v, next, keys)));
        if field == "zones" {
            for id in a.keys().chain(b.keys()) {
                let (prev, next) = (owner(a.get(id)), owner(b.get(id)));
                // Existing voice rooms publish privacy changes synchronously
                // during RoomMap.apply, before OfficeMapDelivery.changed.
                if let Some(incoming) = b.get(id).filter(|z| matches!(z["kind"].as_str(), Some("private" | "meeting"))) {
                    impact.voice_changed |= prev != next || a.get(id).is_none_or(|old| !same(old, incoming, keys));
                }
                if prev != next {
                    impact.affected.extend([prev, next].into_iter().flatten().map(str::to_owned));
                }
            }
        }
    }
    impact.navigation |= impact.geometry;
    let a = index(before["props"].as_array()?)?;
    let b = index(after["props"].as_array()?)?;
    for id in a.keys().chain(b.keys().filter(|k| !a.contains_key(*k))) {
        let (prev, next) = (a.get(id), b.get(id));
        if prev.zip(next).is_some_and(|(p, n)| same(p, n, PROP_FIELDS)) {
            continue;
        }
        impact.changed_props += 1;
        impact.geometry = true;
        impact.seats |= old.seats.contains(*id) || new.seats.contains(*id);
        impact.navigation |= prev.is_some_and(|p| old.navigation(id, p)) || next.is_some_and(|p| new.navigation(id, p));
    }
    Some(impact)
}

// Stable replacements keep their slot. Only additions may appear at the end.
fn patch(mut before: Value, mut after: Value, base: u64, revision: u64, version: i32) -> Option<Value> {
    let left = before.get_mut("layout")?.get_mut("props")?.take();
    let right = after.get_mut("layout")?.get_mut("props")?.take();
    if before != after || revision <= base {
        return None;
    }
    let left = left.as_array()?;
    let right = right.as_array()?;
    let (a, b) = (index(left)?, index(right)?);
    let removed: Vec<_> = left.iter().filter_map(|p| p["id"].as_str()).filter(|id| !b.contains_key(id)).collect();
    let mut upsert = Vec::new();
    let mut retained = left.iter().filter(|p| p["id"].as_str().is_some_and(|id| b.contains_key(id))).peekable();
    for p in right {
        let id = p["id"].as_str()?;
        if let Some(old) = a.get(id) {
            if retained.next()? != *old {
                return None;
            }
            if p == *old {
                continue;
            }
        } else if retained.peek().is_some() {
            return None;
        }
        upsert.push(p);
    }
    if removed.len() + upsert.len() > MAX_PATCH_CHANGES {
        return None;
    }
    Some(json!({"baseRevision":base,"revision":revision,"configVersion":version,"upsert":upsert,"removed":removed}))
}

pub fn delivery(previous: &PublicMap, next: &PublicMap) -> Option<Delivery> {
    let mut before: Value = serde_json::from_slice(&previous.json).ok()?;
    let mut after: Value = serde_json::from_slice(&next.json).ok()?;
    let impact = compare(&before["config"]["layout"], &after["config"]["layout"], &previous.features, &next.features)?;
    let patch = patch(before.get_mut("config")?.take(), after.get_mut("config")?.take(), previous.sequence, next.sequence, next.versions.config_version)
        .and_then(|p| {
            let small = serde_json::to_vec(&p).ok()?.len() <= LINE_PATCH_LIMIT_BYTES;
            Some((event("props-changed", p)?, small))
        });
    Some(Delivery { impact, patch })
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn typescript_map_changes_owners_and_exact_patches() {
        let corpus: Value = serde_json::from_str(include_str!("../../tests/map-changes.json")).unwrap();
        for (i, pair) in corpus["frames"].as_array().unwrap().windows(2).enumerate() {
            let a = &pair[0];
            let b = &pair[1];
            let expected = &corpus["transitions"][i];
            let before = &a["map"]["config"];
            let after = &b["map"]["config"];
            let impact = compare(&before["layout"], &after["layout"], &Features::read(a).unwrap(), &Features::read(b).unwrap()).unwrap();
            assert_eq!(impact.geometry, expected["worldGeometryChanged"], "geometry {i}");
            assert_eq!(impact.navigation, expected["navigationChanged"], "navigation {i}");
            assert_eq!(impact.seats, expected["seatsChanged"], "seat {i}");
            assert_eq!(json!(impact.affected), expected["owners"], "owners {i}");
            assert_eq!(json!(patch(before.clone(), after.clone(), i as u64, i as u64 + 1, 7)), expected["patch"], "patch {i}");
        }
    }
    #[test]
    fn patches_require_unique_ids_and_stable_slots_with_bounded_change_count() {
        let config = |props: Value| json!({"layout":{"props":props}});
        let a = json!({"id":"a"});
        let b = json!({"id":"b"});
        for props in [json!([a, a]), json!([b, a]), json!([a, {}]), json!((0..401).map(|id| json!({"id":id.to_string()})).collect::<Vec<_>>())] {
            assert!(patch(config(json!([a])), config(props), 0, 1, 1).is_none());
        }
    }
}
