//! Static indices are built beside map decoding. Applying them only reconciles
//! live occupants, reservations and current movement against the new geometry.
use super::{FinishedMap, Notice, Pose, World, private_access::Access, seating::SeatIndex, travel::Travel, vehicles::Vehicles};
use office_rules::zones::zone_at;
use std::{collections::HashMap, sync::Arc};
mod plan;
pub use plan::MapOccupants;

pub struct PreparedMap {
    map: Arc<FinishedMap>,
    seats: SeatIndex,
    vehicles: Vehicles,
    access: Access,
    vehicle_ids: HashMap<Arc<str>, usize>,
    retired_grid: Option<super::searches::RetiredGrid>,
    plan: Option<plan::Plan>,
}

impl PreparedMap {
    pub fn new(map: FinishedMap) -> Self {
        Self {
            seats: SeatIndex::new(&map),
            vehicles: Vehicles::new(&map),
            access: Access::new(&map),
            vehicle_ids: map.vehicles.iter().enumerate().map(|(index, v)| (v.id.clone(), index)).collect(),
            map: Arc::new(map),
            retired_grid: None,
            plan: None,
        }
    }
}

impl World {
    /// The room drops retired geometry on its blocking preparation worker.
    pub fn take_retired_maps(&mut self) -> Vec<PreparedMap> {
        std::mem::take(&mut self.retired_maps)
    }

    pub fn apply_map(
        &mut self,
        mut next: PreparedMap,
        navigation_changed: bool,
        geometry_changed: bool,
        seats_changed: bool,
        now_ms: u64,
    ) -> Option<Vec<String>> {
        if navigation_changed && geometry_changed {
            next.catch_up_vehicles(self);
        }
        if navigation_changed && geometry_changed && !self.map_plan_current(&next) {
            self.retired_maps.push(next);
            return None;
        }
        if geometry_changed {
            self.world_version = self.world_version.wrapping_add(1);
            for p in self.people.values_mut() {
                p.world_version = self.world_version;
            }
        }
        // Colours and decoration never alter the finished movement rules. Keep
        // the immutable snapshot and its in-flight searches for those saves.
        if !navigation_changed {
            self.retired_maps.push(next);
            return Some(vec![]);
        }

        let old = self.map.clone();
        let mut cancel_desks = Vec::new();
        for (id, p) in &mut self.people {
            if let Some(travel) = &mut p.travel {
                match travel {
                    Travel::Journey(j) => {
                        if j.desk_zone().is_some_and(|zone| next.map.zone_owners.get(zone).and_then(Option::as_deref) != Some(p.profile.username.as_str())) {
                            cancel_desks.push(id.clone());
                        }
                        j.map_changed(&old, &next.map, now_ms);
                    }
                    Travel::Follow(f) => f.map_changed(now_ms),
                }
            }
            if seats_changed {
                p.next_offer_ms = 0;
            }
            if let Some(index) = p.offered {
                p.offered = Some(old.seats.get(index).and_then(|seat| next.seats.index(&seat.id)).unwrap_or(usize::MAX));
            }
            if p.sitting.as_ref().is_some_and(|id| next.seats.index(id).is_none()) {
                p.sitting = None;
            }
        }
        for id in cancel_desks {
            self.cancel_desk_map(&id);
        }
        self.meet_map_changed(&next.map, now_ms);
        let changed_zones = self.access.map_changed(&mut next.access);
        next.vehicles.retain_live(&next.map, &next.vehicle_ids, &self.vehicles, &mut self.people, &mut self.directed);
        std::mem::swap(&mut self.map, &mut next.map);
        std::mem::swap(&mut self.seats, &mut next.seats);
        std::mem::swap(&mut self.vehicles, &mut next.vehicles);
        next.retired_grid = self.searches.retire_grid();
        self.retired_maps.push(next);
        self.ways = Default::default();
        self.access.overlay_dirty = true;
        for zone in changed_zones {
            self.map_voice_changed(&zone);
        }
        self.reconcile_map_zones();
        self.private_reconcile(now_ms);
        let close = if geometry_changed {
            match self.retired_maps.last_mut().and_then(|map| map.plan.take()) {
                Some(plan) => self.apply_map_plan(plan),
                None => vec![],
            }
        } else {
            vec![]
        };
        // Relocation may cross a voice boundary. The actor publishes the map
        // before refreshing the conversations on those new positions.
        self.reconcile_map_zones();
        self.private_reconcile(now_ms);
        if geometry_changed {
            self.next_recovery_ms = 0;
        }
        Some(close)
    }

    fn reconcile_map_zones(&mut self) {
        for (id, p) in &mut self.people {
            let next = zone_at(p.position, &self.map.zones, None).map(|z| z.id.clone());
            if p.zone_id != next {
                p.zone_id = next;
                self.directed.push((
                    id.clone(),
                    Notice::Zone(
                        p.zone_id.clone(),
                        p.zone_id.as_ref().is_some_and(|zone| self.access.fenced.contains(zone) || self.access.zones.get(zone).is_some_and(|z| z.locked)),
                    ),
                ));
            }
        }
    }
}
