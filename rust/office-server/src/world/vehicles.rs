//! The map owns the catalogue and the original poses. A live pose survives
//! while the last rider is in the roster, including while parked or away.
use super::{FinishedMap, Notice, Person, Pose, World, progress::distance, travel::Travel};
use office_rules::{
    Position,
    collision::{BlockerGrid, World as Rules},
    vehicles::{exit_position, footprint},
};
use std::sync::Arc;

const DRIVER_RADIUS_M: f64 = 0.48;
const DRIVE_FACTOR: f64 = 5.;
const POSITION_EPSILON_M: f64 = 0.001;
const YAW_EPSILON_RAD: f64 = 0.001;

#[derive(Clone, Default, PartialEq)]
pub(super) struct Mount {
    pub index: usize,
    pub prop: Option<Arc<str>>,
    pub vehicle: Option<Arc<str>>,
}
impl Mount {
    pub fn driving(&self) -> bool {
        self.vehicle.is_some()
    }
    pub fn driver(&self) -> Option<usize> {
        self.driving().then_some(self.index)
    }
    fn held(&self) -> Option<usize> {
        self.prop.as_ref().map(|_| self.index)
    }
}

#[derive(Clone, Copy)]
struct LivePose {
    at: Position,
    rotation: f64,
}

pub(super) struct Vehicles {
    poses: Vec<LivePose>,
    blocker_indices: Vec<Option<usize>>,
    // The reference defers sub-millimetre movements until the next refresh.
    // Parking must publish the exact pose even after one of those ticks.
    grid_dirty: bool,
    pub grid: Option<Arc<BlockerGrid>>,
    pub revision: u64,
    activity: Vec<(String, &'static str, Arc<str>)>,
}

impl Vehicles {
    pub(super) fn live_pose(&self, mount: &Mount) -> Option<(Position, f64)> {
        let pose = self.poses.get(mount.held()?)?;
        Some((pose.at, pose.rotation))
    }

    pub(super) fn plan_pose(&mut self, map: &FinishedMap, index: usize, at: Position, rotation: f64) {
        if let Some(pose) = self.poses.get_mut(index) {
            *pose = LivePose { at, rotation };
            if let (Some(blocker), Some(grid), Some(Some(slot))) =
                (map.vehicles.get(index).and_then(|v| v.blocker(at, rotation)), &mut self.grid, self.blocker_indices.get(index))
            {
                Arc::make_mut(grid).replace(*slot, blocker);
            }
        }
    }
    pub fn new(map: &FinishedMap) -> Self {
        crate::counters::VEHICLE_REBUILDS.add(1);
        let poses = map.vehicles.iter().map(|v| LivePose { at: v.position, rotation: v.rotation }).collect();
        let mut next = 0;
        let blocker_indices = map
            .vehicles
            .iter()
            .map(|v| {
                v.collision.then(|| {
                    let index = next;
                    next += 1;
                    index
                })
            })
            .collect();
        let mut vehicles = Self { poses, blocker_indices, grid_dirty: false, grid: None, revision: 0, activity: vec![] };
        vehicles.grid = vehicles.blockers(map, None);
        vehicles
    }

    pub(super) fn retain_live(
        &mut self,
        map: &FinishedMap,
        ids: &std::collections::HashMap<Arc<str>, usize>,
        old: &Self,
        people: &mut std::collections::BTreeMap<String, Person>,
        directed: &mut Vec<(String, Notice)>,
    ) {
        self.revision = old.revision.wrapping_add(1);
        for (id, p) in people {
            let Some(prop) = p.mount.prop.as_deref() else { continue };
            let mapped =
                ids.get(prop).copied().filter(|&i| map.vehicles.get(i).is_some_and(|v| p.mount.vehicle.as_ref().is_none_or(|kind| *kind == v.vehicle_id)));
            let Some(index) = mapped else {
                if p.mount.driving() {
                    directed.push((id.clone(), Notice::Exited));
                }
                p.mount = Mount::default();
                p.vehicle = Pose::new(p.position, p.rotation);
                continue;
            };
            let previous = old.poses.get(p.mount.index).copied();
            p.mount.index = index;
            if let (Some(previous), Some(pose)) = (previous, self.poses.get_mut(index)) {
                *pose = previous;
                if let (Some(blocker), Some(grid), Some(Some(slot))) =
                    (map.vehicles[index].blocker(previous.at, previous.rotation), &mut self.grid, self.blocker_indices.get(index))
                {
                    Arc::make_mut(grid).replace(*slot, blocker);
                }
            }
        }
    }

    fn blockers(&self, map: &FinishedMap, reset: Option<usize>) -> Option<Arc<BlockerGrid>> {
        let blocks: Vec<_> = map
            .vehicles
            .iter()
            .zip(&self.poses)
            .enumerate()
            .filter_map(|(i, (v, pose))| if Some(i) == reset { v.blocker(v.position, v.rotation) } else { v.blocker(pose.at, pose.rotation) })
            .collect();
        (!blocks.is_empty()).then(|| Arc::new(BlockerGrid::new(blocks)))
    }

    // Spawn must be tried before committing a takeover. Test it with exactly
    // the blockers that will remain once the old line has been removed.
    pub fn arrival(&self, map: &FinishedMap, old: Option<&Person>) -> Option<Arc<BlockerGrid>> {
        match old.and_then(|p| p.mount.held()) {
            Some(i) => self.blockers(map, Some(i)),
            None => self.grid.clone(),
        }
    }

    fn refresh(&mut self, map: &FinishedMap) {
        if !self.grid_dirty {
            return;
        }
        crate::counters::VEHICLE_UPDATES.add(1);
        self.grid_dirty = false;
        self.grid = self.blockers(map, None);
        self.revision = self.revision.wrapping_add(1);
    }

    pub fn release(&mut self, map: &FinishedMap, mount: &Mount) {
        if let Some(i) = mount.held()
            && let (Some(v), Some(pose)) = (map.vehicles.get(i), self.poses.get_mut(i))
        {
            self.grid_dirty |= v.collision && (pose.at != v.position || pose.rotation != v.rotation);
            *pose = LivePose { at: v.position, rotation: v.rotation };
        }
        self.refresh(map);
    }

    fn sync(&mut self, map: &FinishedMap, p: &mut Person) -> bool {
        let Some(i) = p.mount.driver() else { return false };
        let Some(pose) = self.poses.get_mut(i) else { return false };
        if map.vehicles.get(i).is_some_and(|v| v.collision) {
            self.grid_dirty |= pose.at != p.position || pose.rotation != p.rotation;
        }
        let changed = distance(pose.at, p.position) > POSITION_EPSILON_M || (pose.rotation - p.rotation).abs() > YAW_EPSILON_RAD;
        *pose = LivePose { at: p.position, rotation: p.rotation };
        p.vehicle = Pose::new(p.position, p.rotation);
        changed
    }

    pub fn finish_tick<'a>(&mut self, map: &FinishedMap, people: impl Iterator<Item = &'a mut Person>) {
        let mut moved = false;
        for p in people.filter(|p| p.available() && p.mount.driving()) {
            if self.sync(map, p) {
                moved = true;
            }
        }
        if moved {
            self.refresh(map);
        }
    }

    pub fn rules<'a>(&'a self, map: &'a FinishedMap, driver: Option<usize>, ghost: bool, sprint: bool) -> Rules<'a> {
        travel_rules(map, self.grid.as_deref(), driver, ghost, sprint)
    }
}

pub(super) fn travel_rules<'a>(map: &'a FinishedMap, grid: Option<&'a BlockerGrid>, driver: Option<usize>, ghost: bool, sprint: bool) -> Rules<'a> {
    let mut rules = map.rules(ghost, sprint);
    if !ghost {
        rules.moving = grid;
    }
    if let Some(v) = driver.and_then(|i| map.vehicles.get(i)) {
        rules.radius_m = rules.radius_m.max(DRIVER_RADIUS_M);
        rules.speed_mps = map.speed_mps * DRIVE_FACTOR;
        if !ghost {
            rules.own_vehicle = Some(&v.id);
        }
    }
    rules
}

impl World {
    pub fn take_vehicle_activity(&mut self) -> Vec<(String, &'static str, Arc<str>)> {
        std::mem::take(&mut self.vehicles.activity)
    }

    pub(super) fn vehicle_event(&mut self, id: &str, prop: Option<&str>, interact: bool) {
        let Some(p) = self.target(id) else { return };
        if matches!(p.travel, Some(Travel::Journey(_))) {
            self.stop_travel(id, true);
        } else if let Some(Travel::Follow(f)) = self.people.get_mut(id).and_then(|p| p.travel.as_mut()) {
            f.vehicle_command(!interact);
        }
        if self.people[id].mount.driving() {
            self.exit_vehicle(id);
            return;
        }
        if !interact {
            return;
        }
        let Some((index, v)) = self.map.vehicles.iter().enumerate().find(|(_, v)| v.drivable && Some(v.id.as_ref()) == prop) else { return };
        if self.people.values().any(|p| p.mount.driver() == Some(index)) {
            self.tell(id, Notice::VehicleStatus("occupied"));
            return;
        }
        let Some(&pose) = self.vehicles.poses.get(index) else { return };
        if distance(self.people[id].position, pose.at) > self.map.vehicle_reach_m {
            self.tell(id, Notice::VehicleStatus("too-far"));
            return;
        }
        for (other, p) in &mut self.people {
            if other != id && p.mount.held() == Some(index) {
                p.mount = Mount::default();
            }
        }
        let Some(p) = self.people.get_mut(id) else { return };
        if p.mount.held() != Some(index) {
            self.vehicles.release(&self.map, &p.mount);
        }
        if let Some(Travel::Follow(f)) = &mut p.travel {
            f.vehicle_command(true);
        }
        p.mount = Mount { index, prop: Some(v.id.clone()), vehicle: Some(v.vehicle_id.clone()) };
        p.vehicle = Pose::new(pose.at, pose.rotation);
        p.rotation = pose.rotation;
        p.sitting = None;
        p.riding_horse = false;
        p.signals.stand_for_movement();
        self.vehicles.activity.push((p.profile.username.clone(), "vehicle.enter", v.vehicle_id.clone()));
        self.tell(id, Notice::Entered(v.vehicle_id.clone()));
    }

    pub(super) fn exit_vehicle(&mut self, id: &str) -> bool {
        let Some(p) = self.people.get(id) else { return false };
        let Some(v) = p.mount.driver().and_then(|i| self.map.vehicles.get(i)) else { return false };
        // Land as a pedestrian. Keep the own-prop exclusion even for the
        // fallback spawn search, with this person's current access restrictions.
        let mut rules = self.vehicles.rules(&self.map, None, false, false);
        rules.own_vehicle = Some(&v.id);
        rules.access = &p.access;
        let size = footprint(v.width, v.depth, p.rotation);
        let exit = exit_position(p.position, Some(size), &rules, &self.map.ghost).or_else(|| {
            let occupied: Vec<_> = self.people.iter().filter(|(other, _)| other.as_str() != id).map(|(_, p)| p.position).collect();
            self.spawn(None, &occupied, rules)
        });
        let Some(at) = exit else { return false };
        let Some(p) = self.people.get_mut(id) else { return false };
        self.vehicles.sync(&self.map, p);
        self.vehicles.refresh(&self.map);
        p.position = at;
        p.sitting = None;
        p.mount.vehicle = None;
        self.vehicles.activity.push((p.profile.username.clone(), "vehicle.leave", v.vehicle_id.clone()));
        self.tell(id, Notice::Exited);
        true
    }
}
