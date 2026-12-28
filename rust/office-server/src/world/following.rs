//! FollowPeople and followApproach. An alert means the initial approach was
//! possible. Before that point only the requester has heard about the follow.
use super::{
    INPUT_TIMEOUT_MS, Person, World,
    notices::Notice,
    progress::{Step, Walk, distance},
    searches::{Answer, Pending, Request, SubmitError},
    travel::Travel,
};
use office_rules::{Position, routes::Goal};

const REPATH_INTERVAL_MS: u64 = 350;
const TARGET_DRIFT_M: f64 = 0.65;
const ARRIVAL_DISTANCE_M: f64 = 1.45;
const COINCIDENT_M: f64 = 0.01;
const MIN_FOLLOW_M: f64 = 1.35;
const WALKING_RADIUS_M: f64 = 0.45;

pub(super) struct Follow {
    pub target: String,
    established: bool,
    next_repath: u64,
    last_target: Position,
    waiting_for_worker: bool,
    needs_repath: bool,
    pending: Option<Approach>,
    walk: Option<Walk>,
}
struct Approach {
    job: Pending,
    target: Position,
    speed_mps: f64,
    started: u64,
}

fn approach(id: &str, from: Position, target: Position, radius: f64) -> Position {
    let (mut dx, mut dz) = (from.x - target.x, from.z - target.z);
    let mut metres = distance(from, target);
    if metres < COINCIDENT_M {
        let seed = id.chars().fold(0_i32, |s, c| s.wrapping_mul(31).wrapping_add(c.encode_utf16(&mut [0; 2])[0] as i32));
        let angle = (seed.unsigned_abs() % 6283) as f64 / 1000.;
        dx = angle.cos();
        dz = angle.sin();
        metres = 1.;
    }
    let gap = MIN_FOLLOW_M.max(WALKING_RADIUS_M + radius);
    Position { x: target.x + dx / metres * gap, z: target.z + dz / metres * gap }
}

fn name(p: &Person) -> String {
    if p.name().is_empty() { "Someone".into() } else { p.name().to_owned() }
}

impl World {
    fn speed(&self, target: &str, now: u64) -> f64 {
        let p = &self.people[target];
        if let Some(Travel::Journey(j)) = &p.travel
            && let Some(speed) = j.speed()
        {
            return speed;
        }
        let sprint = p.input.is_some_and(|i| i.sprint && now.saturating_sub(i.at_ms) <= INPUT_TIMEOUT_MS);
        self.vehicles.rules(&self.map, p.mount.driver(), false, sprint || p.riding_horse).speed_mps
    }
    pub(super) fn begin_follow(&mut self, id: &str, other: &str, now: u64) {
        if !self.people.get_mut(id).is_some_and(|p| p.admit_search(now)) {
            return;
        }
        let Some(target) = self.target(other).filter(|_| id != other && !self.people[id].mount.driving()) else {
            self.tell(id, Notice::Follow { status: "unavailable", target: other.into(), name: None });
            return;
        };
        let mut follow = Follow {
            target: other.to_owned(),
            established: false,
            next_repath: now,
            last_target: target.position,
            waiting_for_worker: false,
            needs_repath: false,
            pending: None,
            walk: None,
        };
        let target_name = name(target);
        self.stop_travel(id, true);
        let Some(p) = self.people.get_mut(id) else { return };
        p.riding_horse = false;
        p.signals.stand_for_movement();
        p.input = None;
        self.tell(id, Notice::Follow { status: "started", target: other.into(), name: Some(target_name) });
        if follow.repath(self, id, now)
            && let Some(p) = self.people.get_mut(id)
        {
            p.travel = Some(Travel::Follow(follow));
        }
    }
    pub(super) fn stop_follow(&mut self, id: &str, reason: &'static str) {
        let Some(p) = self.people.get_mut(id) else { return };
        if matches!(p.travel, Some(Travel::Follow(_)))
            && let Some(Travel::Follow(f)) = p.travel.take()
        {
            f.end(self, id, reason);
        }
    }
}

impl Follow {
    pub(super) fn invalidate_search(&mut self, now: u64) {
        if self.pending.take().is_some() {
            self.waiting_for_worker = false;
            self.needs_repath = true;
            self.next_repath = now;
        }
    }
    pub(super) fn map_changed(&mut self, now: u64) {
        self.pending = None;
        self.waiting_for_worker = false;
        self.needs_repath = true;
        self.next_repath = now;
        if let Some(walk) = &mut self.walk {
            walk.static_changed = true;
        }
    }
    pub(super) fn vehicle_command(&mut self, clear_route: bool) {
        // A navigation intent fences searches even when the interaction
        // is refused. Dismount clears the walk but not the follow itself.
        self.pending = None;
        self.waiting_for_worker = false;
        if clear_route {
            self.walk = None;
        }
    }
    pub fn end(&self, world: &mut World, id: &str, reason: &'static str) {
        world.tell(id, Notice::Follow { status: reason, target: self.target.clone(), name: None });
        if self.established {
            world.tell(&self.target, Notice::Ended { follower: id.into(), reason });
        }
    }

    fn accept(&mut self, world: &mut World, id: &str, target: Position, now: u64) {
        self.needs_repath = false;
        self.last_target = target;
        self.next_repath = now.saturating_add(REPATH_INTERVAL_MS);
        if !self.established {
            self.established = true;
            world.tell(&self.target, Notice::Alert { follower: id.into(), name: name(&world.people[id]) });
        }
    }

    fn unavailable_path(&mut self, world: &mut World, id: &str, now: u64) -> bool {
        self.next_repath = now.saturating_add(REPATH_INTERVAL_MS);
        if !self.established {
            self.end(world, id, "unreachable");
        }
        self.established
    }

    fn repath(&mut self, world: &mut World, id: &str, now: u64) -> bool {
        self.waiting_for_worker = false;
        self.needs_repath = false;
        let target = world.people[&self.target].position;
        let start = world.people[id].position;
        let at = approach(id, start, target, world.map.radius_m);
        if distance(start, at) <= ARRIVAL_DISTANCE_M {
            self.walk = None;
            self.accept(world, id, target, now);
            return true;
        }
        let request = Request {
            occupied_seats: vec![],
            driver: None,
            overlay: world.vehicles.grid.clone(),
            access: world.people[id].access.clone(),
            revision: world.vehicles.revision,
            start,
            goal: Goal::Place(at),
            taken: Vec::new(),
            follow: true,
            recovery: None,
            adjust: None,
        };
        let job = match world.searches.submit(&world.map, id, request) {
            Ok(job) => job,
            // This approach already passed admission. Retry it next tick
            // while the cancelled job still owns this session's worker slot.
            Err(SubmitError::PreviousJob) => {
                self.waiting_for_worker = true;
                return true;
            }
            Err(SubmitError::Full) => return self.unavailable_path(world, id, now),
        };
        self.pending = Some(Approach { job, target, speed_mps: world.speed(&self.target, now), started: now });
        true
    }

    pub fn tick(&mut self, world: &mut World, id: &str, now: u64) -> bool {
        let Some(target) = world.target(&self.target).filter(|_| !world.people[id].mount.driving()).map(|p| p.position) else {
            self.end(world, id, "target-left");
            return false;
        };
        let speed = world.speed(&self.target, now);
        if let Some(pending) = self.pending.as_mut()
            && let Some(result) = world.poll_route(id, &mut pending.job)
        {
            let Some(search) = self.pending.take() else { return false };
            let drift = distance(search.target, target);
            let expected = speed.max(search.speed_mps) * now.saturating_sub(search.started) as f64 / 1000.;
            if drift > TARGET_DRIFT_M + expected || (!matches!(result, Answer::Found(..)) && drift > TARGET_DRIFT_M) {
                self.next_repath = now;
            } else {
                match result {
                    Answer::Found(route, _) => {
                        self.walk = (!route.points.is_empty()).then(|| Walk::new(route.points, world.vehicles.revision));
                        self.accept(world, id, search.target, now);
                    }
                    Answer::Retry | Answer::Blocked => {
                        self.next_repath = now;
                        self.needs_repath = true;
                    }
                    _ if !self.unavailable_path(world, id, now) => return false,
                    _ => {}
                }
            }
        }
        if self.walk.as_mut().is_some_and(|walk| world.blocked_way(id, walk)) {
            self.walk = None;
            self.next_repath = now;
            self.needs_repath = true;
        }
        if let Some(walk) = &mut self.walk {
            let mut rules = world.vehicles.rules(&world.map, None, false, false);
            rules.speed_mps = speed;
            let access = world.people[id].access.clone();
            rules.access = &access;
            let Some(player) = world.people.get_mut(id) else { return false };
            player.input = None;
            match walk.advance(player, rules) {
                Step::HeldUp => {
                    self.end(world, id, "blocked");
                    return false;
                }
                Step::Arrived => self.walk = None,
                Step::Walking => {}
            }
        }
        if self.waiting_for_worker
            || (self.pending.is_none()
                && now >= self.next_repath
                && (self.needs_repath || !self.established || distance(target, self.last_target) >= TARGET_DRIFT_M)
                && world.people.get_mut(id).is_some_and(|p| p.admit_search(now)))
        {
            return self.repath(world, id, now);
        }
        true
    }
}
