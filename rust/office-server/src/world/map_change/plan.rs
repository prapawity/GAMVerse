//! Expensive recovery probes run on a blocking worker. A plan can only move a
//! person from the same pose, with the same access, into a still-free place.
use super::*;
use crate::world::{person::Profile, private_access::Admission, vehicles::Mount};
use office_rules::{
    Position,
    collision::{Blocker, World as Rules},
    js_math::hypot,
};
use std::{
    collections::{BTreeMap, BTreeSet},
    time::{Duration, Instant},
};

const PERSON_SPACING_M: f64 = 0.9;

struct Occupant {
    position: Position,
    rotation: f64,
    mount: Mount,
    live_pose: Option<(Position, f64)>,
    sitting: Option<Arc<str>>,
    ghost: bool,
    presence: &'static str,
    connected: bool,
    profile: Arc<Profile>,
}
struct Lock {
    id: String,
    revision: u64,
    owner: Option<String>,
    meeting: bool,
    admissions: Vec<Admission>,
}
pub struct MapOccupants {
    map: Arc<FinishedMap>,
    people: BTreeMap<String, Occupant>,
    locks: Vec<Lock>,
    fenced: BTreeSet<String>,
    now_ms: u64,
}
pub(super) struct Plan {
    snapshot: MapOccupants,
    moves: Vec<Move>,
    complete: bool,
}
struct Move {
    id: String,
    at: Option<Position>,
    nearby: bool,
}

impl World {
    pub fn map_occupants(&self) -> MapOccupants {
        MapOccupants {
            map: self.map.clone(),
            people: self
                .people
                .iter()
                .map(|(id, p)| {
                    (
                        id.clone(),
                        Occupant {
                            position: p.position,
                            rotation: p.rotation,
                            mount: p.mount.clone(),
                            live_pose: self.vehicles.live_pose(&p.mount),
                            sitting: p.sitting.clone(),
                            ghost: p.ghost,
                            presence: p.presence,
                            connected: p.connected,
                            profile: p.profile.clone(),
                        },
                    )
                })
                .collect(),
            locks: self
                .access
                .zones
                .iter()
                .filter(|(_, z)| z.locked)
                .map(|(id, z)| Lock {
                    id: id.clone(),
                    revision: z.revision,
                    owner: z.owner.clone(),
                    meeting: z.meeting,
                    admissions: z.admissions.values().cloned().collect(),
                })
                .collect(),
            fenced: self.access.fenced.clone(),
            now_ms: self.access.now_ms,
        }
    }

    pub fn map_plan_current(&self, prepared: &PreparedMap) -> bool {
        let Some(plan) = &prepared.plan else { return false };
        if !plan.complete
            || !Arc::ptr_eq(&plan.snapshot.map, &self.map)
            || self.people.len() != plan.snapshot.people.len()
            || self.access.fenced != plan.snapshot.fenced
            || self.access.zones.values().filter(|z| z.locked).count() != plan.snapshot.locks.len()
            || plan.snapshot.locks.iter().any(|z| {
                self.access.zones.get(&z.id).is_none_or(|current| !current.locked || current.revision != z.revision)
                    || z.admissions.iter().any(|admission| admission.expires_at_ms.is_some_and(|at| at > plan.snapshot.now_ms && at <= self.access.now_ms))
            })
        {
            return false;
        }
        let moves: BTreeMap<_, _> = plan.moves.iter().map(|m| (m.id.as_str(), m)).collect();
        let final_positions: Vec<_> = self
            .people
            .iter()
            .map(|(id, p)| {
                let at = moves.get(id.as_str()).and_then(|m| m.at).unwrap_or(p.position);
                (id.as_str(), at)
            })
            .collect();
        for (id, p) in &self.people {
            let Some(previous) = plan.snapshot.people.get(id) else { return false };
            // Moving props change collision for every relocation, including
            // those of people whose own position did not change.
            if p.mount != previous.mount || self.vehicles.live_pose(&p.mount) != previous.live_pose {
                return false;
            }
            if let Some(moved) = moves.get(id.as_str()) {
                if p.position != previous.position
                    || p.rotation != previous.rotation
                    || p.ghost != previous.ghost
                    || p.presence != previous.presence
                    || p.connected != previous.connected
                    || p.sitting != previous.sitting
                    || p.profile != previous.profile
                {
                    return false;
                }
                if let Some(at) = moved.at
                    && final_positions.iter().any(|(other, occupied)| *other != id && hypot(occupied.x - at.x, occupied.z - at.z) < PERSON_SPACING_M)
                {
                    return false;
                }
            } else if !p.ghost && !prepared.plan_rules(&p.mount).is_walkable(p.position) {
                return false;
            }
        }
        true
    }

    pub(super) fn apply_map_plan(&mut self, plan: Plan) -> Vec<String> {
        let mut close = Vec::new();
        for moved in plan.moves {
            let Some(p) = self.people.get_mut(&moved.id) else { continue };
            if let Some(at) = moved.at {
                p.position = at;
                if !moved.nearby {
                    p.marker = Pose::new(at, p.rotation);
                }
                if moved.nearby && p.sitting.is_none() {
                    self.tell(&moved.id, Notice::MovedAside("placed"));
                }
            } else {
                p.presence = "away";
                close.push(moved.id);
            }
        }
        close
    }
}

impl PreparedMap {
    pub const PLAN_TIMEOUT: Duration = Duration::from_secs(2);
    pub fn ready_to_apply(&mut self, world: &World) -> bool {
        self.catch_up_vehicles(world);
        world.map_plan_current(self)
    }

    pub fn complete(&self) -> bool {
        self.plan.as_ref().is_some_and(|p| p.complete)
    }

    pub fn relocated(&self) -> usize {
        self.plan.as_ref().map_or(0, |p| p.moves.len())
    }

    // If nobody needed relocation, the only remaining question is whether
    // everyone still fits. Bring the worker's private collision grid up to
    // date before map_plan_current checks all current positions. A computed
    // destination, on the other hand, depends on the original vehicle poses.
    pub(super) fn catch_up_vehicles(&mut self, world: &World) {
        let Some(plan) = &mut self.plan else { return };
        if !plan.moves.is_empty() {
            return;
        }
        for (id, previous) in &mut plan.snapshot.people {
            let Some(prop) = previous.mount.prop.as_deref() else { continue };
            let Some(p) = world.people.get(id).filter(|p| p.mount == previous.mount) else { continue };
            let current = world.vehicles.live_pose(&p.mount);
            if current == previous.live_pose {
                continue;
            }
            let Some((at, rotation)) = current else { continue };
            if let Some(&index) = self.vehicle_ids.get(prop)
                && self.map.vehicles.get(index).is_some_and(|v| p.mount.vehicle.as_ref().is_none_or(|kind| *kind == v.vehicle_id))
            {
                self.vehicles.plan_pose(&self.map, index, at, rotation);
            }
            previous.live_pose = current;
        }
    }

    fn plan_rules<'a>(&'a self, mount: &'a Mount) -> Rules<'a> {
        let mut rules = self.map.rules(false, false);
        rules.moving = self.vehicles.grid.as_deref();
        rules.own_vehicle = mount.prop.as_deref().filter(|prop| {
            mount.vehicle.is_some()
                && self.vehicle_ids.get(*prop).is_some_and(|&i| self.map.vehicles.get(i).is_some_and(|v| Some(&v.vehicle_id) == mount.vehicle.as_ref()))
        });
        rules
    }
    fn denied(&self, id: &str, p: &Occupant, snapshot: &MapOccupants) -> Vec<Blocker> {
        self.map
            .zones
            .iter()
            .filter(|z| {
                if snapshot.fenced.contains(&z.id) {
                    return true;
                }
                let Some(lock) = snapshot.locks.iter().find(|l| l.id == z.id) else { return false };
                let meeting = self.map.zone_metadata.get(&z.id).is_some_and(|(kind, _)| kind == "meeting");
                let owner = self.map.zone_owners.get(&z.id).and_then(Option::as_deref);
                let same = lock.owner.as_deref() == owner && lock.meeting == meeting;
                let can_enter = p.presence == "online"
                    && ((!meeting && owner == Some(p.profile.username.as_str()))
                        || (same
                            && lock
                                .admissions
                                .iter()
                                .any(|a| a.session_id == id && a.username == p.profile.username && a.expires_at_ms.is_none_or(|at| at > snapshot.now_ms))));
                !can_enter
            })
            .map(|z| Blocker { x: z.x, z: z.z, width: z.width, depth: z.depth, ..Default::default() })
            .collect()
    }

    pub fn plan(mut self, snapshot: MapOccupants) -> Self {
        // A rider may have left or changed vehicles since the previous attempt.
        // Reset only poses previously overlaid on the immutable exported map.
        if let Some(old) = self.plan.take() {
            for previous in old.snapshot.people.values() {
                if let Some(index) = previous.mount.prop.as_ref().and_then(|id| self.vehicle_ids.get(id))
                    && let Some(v) = self.map.vehicles.get(*index)
                {
                    self.vehicles.plan_pose(&self.map, *index, v.position, v.rotation);
                }
            }
        }
        let until = Instant::now() + Self::PLAN_TIMEOUT;
        let cancelled = || Instant::now() >= until;
        for p in snapshot.people.values() {
            if let (Some(prop), Some((at, yaw))) = (p.mount.prop.as_deref(), p.live_pose)
                && let Some(index) = self
                    .vehicle_ids
                    .get(prop)
                    .copied()
                    .filter(|&i| self.map.vehicles.get(i).is_some_and(|v| p.mount.vehicle.as_ref().is_none_or(|kind| *kind == v.vehicle_id)))
            {
                self.vehicles.plan_pose(&self.map, index, at, yaw);
            }
        }
        let mut positions: BTreeMap<_, _> = snapshot.people.iter().map(|(id, p)| (id.as_str(), p.position)).collect();
        let mut moves = Vec::new();
        for (id, p) in &snapshot.people {
            if cancelled() {
                break;
            }
            let mut rules = self.plan_rules(&p.mount);
            if p.ghost || rules.is_walkable(p.position) {
                continue;
            }
            let denied = self.denied(id, p, &snapshot);
            rules.access = &denied;
            let occupied: Vec<_> = positions.iter().filter(|(other, _)| **other != id.as_str()).map(|(_, at)| *at).collect();
            let nearby = self.map.free_place_near(p.position, &occupied, rules, &cancelled);
            let at = nearby.or_else(|| if cancelled() { None } else { self.map.spawn(None, &occupied, rules, &cancelled) });
            if let Some(at) = at {
                positions.insert(id, at);
            }
            moves.push(Move { id: id.clone(), at, nearby: nearby.is_some() });
        }
        self.plan = Some(Plan { snapshot, moves, complete: !cancelled() });
        self
    }
}
