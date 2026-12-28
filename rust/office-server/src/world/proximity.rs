//! One numeric graph per office. Edges are direct listeners. Components become
//! voice rooms only after dwell, and must not follow a group through a wall.
use office_rules::{Position, js_math::hypot};
use serde_json::Value;
use std::{
    collections::{BTreeMap, HashMap},
    sync::atomic::{AtomicU64, Ordering},
};
use uuid::Uuid;

pub static PAIR_CHECKS: AtomicU64 = AtomicU64::new(0);
pub static POSSIBLE_PAIRS: AtomicU64 = AtomicU64::new(0);
const EXIT_MARGIN_M: f64 = 0.5;
const JOIN_MS: u64 = 1000;
const MERGE_MS: u64 = 3000;

#[derive(Debug, Clone)]
pub(super) struct Area {
    id: i32,
    left: f64,
    right: f64,
    top: f64,
    bottom: f64,
}
impl Area {
    pub fn parse(v: &Value) -> Option<Self> {
        let number = |key| super::finished::number(v, key);
        let a = Self {
            id: v.get("id")?.as_i64()?.try_into().ok()?,
            left: number("left")?,
            right: number("right")?,
            top: number("top")?,
            bottom: number("bottom")?,
        };
        (a.left < a.right && a.top < a.bottom).then_some(a)
    }
    pub fn at(&self, p: Position) -> Option<i32> {
        (p.x >= self.left && p.x <= self.right && p.z >= self.top && p.z <= self.bottom).then_some(self.id)
    }
}
pub(super) fn new_key() -> String {
    hex::encode(&Uuid::new_v4().as_bytes()[..12])
}
pub(super) struct Point {
    pub serial: u64,
    pub at: Position,
    pub indoor: Option<i32>,
}
#[derive(Clone, Copy, Default)]
struct Edge {
    near: bool,
    since: Option<u64>,
}
#[derive(Default)]
pub(super) struct Graph {
    order: Vec<u64>,
    edges: Vec<Edge>,
    rooms: Vec<Option<i32>>,
    pub groups: Vec<Option<String>>,
    pub peers: Vec<Vec<usize>>,
}
impl Graph {
    // Only re-index the previous edges when the set of eligible people changes.
    fn reindex(&mut self, points: &[Point]) {
        if self.order.iter().copied().eq(points.iter().map(|p| p.serial)) {
            return;
        }
        let n = points.len();
        let prior: BTreeMap<_, _> = self.order.iter().copied().enumerate().map(|(i, k)| (k, i)).collect();
        let old: Vec<_> = points.iter().map(|p| prior.get(&p.serial).copied()).collect();
        let mut edges = vec![Edge::default(); n * n];
        for (i, a) in old.iter().enumerate() {
            if let Some(a) = a {
                for (j, b) in old.iter().enumerate() {
                    if let Some(b) = b {
                        edges[i * n + j] = self.edges[a * self.order.len() + b];
                    }
                }
            }
        }
        self.rooms = old.iter().map(|i| i.and_then(|i| self.rooms[i])).collect();
        self.groups = old.iter().map(|i| i.and_then(|i| self.groups[i].clone())).collect();
        self.order = points.iter().map(|p| p.serial).collect();
        self.edges = edges;
    }
    pub fn update(&mut self, points: &[Point], radius: f64, now: u64) {
        self.reindex(points);
        let n = points.len();
        let mut cells = HashMap::<(i32, i32), Vec<usize>>::new();
        let mut indoor = BTreeMap::<i32, Vec<usize>>::new();
        let mut peers = vec![Vec::new(); n];
        let mut links = vec![Vec::new(); n];
        let mut near_group = vec![false; n];
        let mut checked = 0;
        let mut outside = 0u64;
        let cell = |x: f64| (x / (radius + EXIT_MARGIN_M)).floor() as i32;
        for (j, p) in points.iter().enumerate() {
            if let Some(room) = p.indoor {
                indoor.entry(room).or_default().push(j);
                continue;
            }
            outside += 1;
            let (x, z) = (cell(p.at.x), cell(p.at.z));
            for cx in x - 1..=x + 1 {
                for cz in z - 1..=z + 1 {
                    let Some(bucket) = cells.get(&(cx, cz)) else { continue };
                    for &i in bucket {
                        checked += 1;
                        let prev = self.edges[i * n + j];
                        let other = points[i].at;
                        if hypot(p.at.x - other.x, p.at.z - other.z) <= radius + if prev.near { EXIT_MARGIN_M } else { 0. } {
                            peers[i].push(j);
                            peers[j].push(i);
                            near_group[i] |= self.groups[j].is_some();
                            near_group[j] |= self.groups[i].is_some();
                        }
                    }
                }
            }
            cells.entry((x, z)).or_default().push(j);
        }
        PAIR_CHECKS.fetch_add(checked, Ordering::Relaxed);
        POSSIBLE_PAIRS.fetch_add(outside * outside.saturating_sub(1) / 2, Ordering::Relaxed);
        // Old pairs which have moved out of the broad phase must also lose
        // their exit margin and any time accumulated towards a merge.
        for edge in &mut self.edges {
            edge.near = false;
        }
        for i in 0..n {
            peers[i].sort_unstable();
            for &j in peers[i].iter().filter(|&&j| j > i) {
                let edge = &mut self.edges[i * n + j];
                edge.near = true;
                let (a, b) = (&self.groups[i], &self.groups[j]);
                if a.is_some() && a == b {
                    edge.since = None;
                } else {
                    let dwell = if a.is_some() && b.is_some() {
                        MERGE_MS
                    } else if a.is_some() || b.is_some() || near_group[i] || near_group[j] {
                        JOIN_MS
                    } else {
                        0
                    };
                    if now.saturating_sub(*edge.since.get_or_insert(now)) < dwell {
                        continue;
                    }
                }
                links[i].push(j);
                links[j].push(i);
            }
        }
        for edge in &mut self.edges {
            if !edge.near {
                edge.since = None;
            }
        }
        let mut parts = Vec::new();
        let mut seen = vec![false; n];
        for i in 0..n {
            if seen[i] || links[i].is_empty() {
                continue;
            }
            let mut part = Vec::new();
            let mut pending = vec![i];
            while let Some(k) = pending.pop() {
                if std::mem::replace(&mut seen[k], true) {
                    continue;
                }
                part.push(k);
                pending.extend(&links[k]);
            }
            parts.push(part);
        }
        for part in indoor.into_values().filter(|part| part.len() > 1) {
            for &k in &part {
                peers[k] = part.iter().copied().filter(|&i| i != k).collect();
            }
            parts.push(part);
        }
        let mut claims = Vec::new();
        for (index, part) in parts.iter().enumerate() {
            let mut counts = Vec::<(&str, usize)>::new();
            for &k in part {
                if self.rooms[k] != points[k].indoor {
                    continue;
                }
                let Some(group) = self.groups[k].as_deref() else { continue };
                if let Some((_, count)) = counts.iter_mut().find(|(id, _)| *id == group) {
                    *count += 1;
                } else {
                    counts.push((group, 1));
                }
            }
            claims.extend(counts.into_iter().map(|(id, count)| (index, id, count)));
        }
        claims.sort_by_key(|c| std::cmp::Reverse(c.2));
        let mut ids = vec![None; parts.len()];
        for (index, id, _) in claims {
            if ids[index].is_none() && !ids.contains(&Some(id)) {
                ids[index] = Some(id);
            }
        }
        let mut next = vec![None; n];
        for (part, id) in parts.into_iter().zip(ids) {
            let name = id.map_or_else(new_key, str::to_owned);
            for i in part {
                next[i] = Some(name.clone());
            }
        }
        self.rooms = points.iter().map(|p| p.indoor).collect();
        self.groups = next;
        self.peers = peers;
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn typescript_direct_audiences_dwell_splits_merges_and_indoor_changes() {
        let samples: Vec<Value> = serde_json::from_str(include_str!("../../tests/proximity.json")).unwrap();
        let mut graph = Graph::default();
        let mut observed = BTreeMap::new();
        for s in samples {
            let points: Vec<_> = s["points"]
                .as_array()
                .unwrap()
                .iter()
                .map(|p| Point {
                    serial: p["serial"].as_u64().unwrap(),
                    at: Position { x: p["x"].as_f64().unwrap(), z: p["z"].as_f64().unwrap() },
                    indoor: p["indoor"].as_i64().map(|x| x as i32),
                })
                .collect();
            let now = s["now"].as_u64().unwrap();
            graph.update(&points, 10., now);
            for (i, expected) in s["expected"].as_array().unwrap().iter().enumerate() {
                let peers: Vec<_> = graph.peers[i].iter().map(|&j| points[j].serial).collect();
                let next = observed.len() + 1;
                let group = graph.groups[i].as_ref().map(|id| *observed.entry(id.clone()).or_insert(next));
                assert_eq!(&serde_json::json!({"peers":peers,"group":group}), expected, "at {now}ms, person {i}");
            }
        }
    }
}
