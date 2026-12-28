//! Seat identifiers are resolved once per press. Only the renderer moves to
//! the anchor. The server stays on the walkable side selected by the worker.
use super::{FinishedMap, Notice, World, journeys::Aim};
use office_rules::Position;
use std::{
    collections::{HashMap, HashSet},
    sync::Arc,
};

const SCAN_INTERVAL_MS: u64 = 250;
const BUCKET_M: f64 = 8.;
const MAX_BUCKETS_PER_SEAT: i64 = 16;

fn bucket(x: f64) -> i64 {
    (x / BUCKET_M).floor() as i64
}

#[derive(Default)]
pub(super) struct SeatIndex {
    ids: HashMap<Arc<str>, usize>,
    nearby: HashMap<(i64, i64), Vec<usize>>,
    large: Vec<usize>,
}
impl SeatIndex {
    pub(super) fn index(&self, id: &str) -> Option<usize> {
        self.ids.get(id).copied()
    }
    pub fn new(map: &FinishedMap) -> Self {
        let mut index = Self::default();
        for (i, seat) in map.seats.iter().enumerate() {
            index.ids.insert(seat.id.clone(), i);
            let center = seat.offer_center();
            // Expand the edge's bounding box by the offer radius. One cell
            // lookup then covers rotated benches, including their far ends.
            let reach = map.seat_reach_m + seat.edge_radius();
            let (x0, x1) = (bucket(center.x - reach), bucket(center.x + reach));
            let (z0, z1) = (bucket(center.z - reach), bucket(center.z + reach));
            if (x1 - x0 + 1) * (z1 - z0 + 1) > MAX_BUCKETS_PER_SEAT {
                index.large.push(i);
                continue;
            }
            for x in x0..=x1 {
                for z in z0..=z1 {
                    index.nearby.entry((x, z)).or_default().push(i);
                }
            }
        }
        index
    }

    fn nearest(&self, map: &FinishedMap, at: Position, taken: &HashSet<Arc<str>>) -> Option<usize> {
        let room = |at: Position| map.recovery_zones.iter().find(|z| (at.x - z.x).abs() <= z.width / 2. && (at.z - z.z).abs() <= z.depth / 2.).map(|z| &z.id);
        let nearby = self.nearby.get(&(bucket(at.x), bucket(at.z))).map_or(&[][..], Vec::as_slice);
        crate::counters::SEAT_CANDIDATES.add(nearby.len() + self.large.len());
        let candidates = nearby.iter().chain(&self.large);
        let mut best = None;
        for &i in candidates {
            let Some(seat) = map.seats.get(i) else { continue };
            let distance = seat.edge_distance(at);
            if distance <= map.seat_reach_m
                && best.is_none_or(|prev| (distance, i) < prev)
                && !taken.contains(seat.id.as_ref())
                && room(at) == room(seat.prop)
                && !map.ghost.blocks_way(at, seat.offer_center())
            {
                best = Some((distance, i));
            }
        }
        best.map(|(_, index)| index)
    }
}

impl World {
    pub(super) fn sit(&mut self, id: &str, reference: &str, request: Option<String>, now: u64) {
        let seat = self.seats.ids.get(reference).copied();
        // A legacy bare prop passes the room's existence check, but the
        // search worker matches canonical references only.
        let known_prop = seat.is_none() && {
            let (prop, index) =
                reference.rsplit_once("::seat:").filter(|(_, s)| !s.is_empty() && s.bytes().all(|c| c.is_ascii_digit())).unwrap_or((reference, "0"));
            let digits = index.trim_start_matches('0');
            let canonical = format!("{prop}::seat:{}", if digits.is_empty() { "0" } else { digits });
            self.seats.ids.contains_key(canonical.as_str())
        };
        self.begin_journey(id, Aim::Seat { seat, known_prop }, request, now);
    }

    pub(super) fn occupied_seat_indices(&self, id: &str) -> Vec<usize> {
        self.people
            .iter()
            .filter(|(other, p)| other.as_str() != id && p.online())
            .filter_map(|(_, p)| p.sitting.as_ref().and_then(|seat| self.seats.ids.get(seat).copied()))
            .collect()
    }
    pub(super) fn occupied(&self, id: &str, seat: &str) -> bool {
        self.people.iter().any(|(other, p)| other != id && p.online() && p.sitting.as_deref() == Some(seat))
    }
    pub(super) fn take_seat(&mut self, id: &str, i: usize) -> bool {
        let Some(seat) = self.map.seats.get(i) else { return false };
        if self.occupied(id, &seat.id) {
            return false;
        }
        let Some(p) = self.people.get_mut(id) else { return false };
        p.rotation = (seat.prop.x - p.position.x).atan2(seat.prop.z - p.position.z);
        p.riding_horse = false;
        p.sitting = Some(seat.id.clone());
        true
    }

    pub(super) fn scan_offers(&mut self, now: u64) {
        let occupied: HashSet<_> = self.people.values().filter(|p| p.online()).filter_map(|p| p.sitting.clone()).collect();
        for (id, p) in &mut self.people {
            if !p.available() {
                continue;
            }
            let next = if p.moving || p.sitting.is_some() || p.mount.driving() || p.riding_horse {
                p.next_offer_ms = 0;
                None
            } else {
                if now < p.next_offer_ms {
                    continue;
                }
                p.next_offer_ms = now.saturating_add(SCAN_INTERVAL_MS);
                self.seats.nearest(&self.map, p.position, &occupied)
            };
            if p.offered != next {
                p.offered = next;
                self.directed.push((id.clone(), Notice::SeatOffer(next)));
            }
        }
    }
}
