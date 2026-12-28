//! The room owns the destination, arrival, refusals and retry clock. Workers
//! only see start positions and the geometry and occupancy needed for a route.
use super::{
    FinishedMap, World,
    notices::{JourneyStatus, Notice},
    progress::{Step, Walk, distance, walkable_length},
    searches::{Answer, Pending, Request},
    travel::Travel,
};
use office_rules::{
    Position,
    routes::{Goal, PERSON_SPACING_M, Route},
    zones::zone_at,
};

const SEARCH_PATIENCE_MS: u64 = 10_000;
const SEARCH_RETRY_MS: u64 = 200;
const JOURNEY_MAX_MS: u64 = 180_000;
const MAX_HELD_UP_COUNT: u8 = 3;
const PERSON_MOVED_M: f64 = 1.5;
const ARRIVAL_TOLERANCE_M: f64 = 0.05;
const DESTINATION_CHANGED_M: f64 = 0.5;
const HORSE_ROUTE_MIN_M: f64 = 12.;
const HORSE_FACTOR: f64 = 2.;
const DOUBLE_CLICK_FACTOR: f64 = 3.;
const LONG_WALK_S: f64 = 8.;
const FASTEST_WALK_FACTOR: f64 = 2.5;
const SPOT_STEP_M: f64 = 0.3;
const SPOT_REACH_M: f64 = 3.;

pub(super) enum Aim {
    Place { at: Position, double: bool },
    Person(String),
    Room(String),
    Desk(String),
    Restroom,
    Seat { seat: Option<usize>, known_prop: bool },
}

pub(super) struct Journey {
    aim: Aim,
    name: Option<String>,
    pub(super) request_id: Option<String>,
    started: u64,
    patience: u64,
    retry: Option<u64>,
    pending: Option<Pending>,
    person_at: Option<Position>,
    announced: Option<Position>,
    destination: Option<Position>,
    destination_seat: Option<usize>,
    walk: Option<Walk>,
    speed_mps: f64,
    held_up: u8,
    freed: bool,
}

impl World {
    pub(super) fn cancel_restroom(&mut self, id: &str) {
        if self.people.get(id).is_some_and(|p| matches!(&p.travel, Some(Travel::Journey(j)) if matches!(j.aim, Aim::Restroom))) {
            self.stop_travel(id, true);
        }
    }
    pub(super) fn begin_room_journey(&mut self, id: &str, zone: &str, request_id: Option<String>, now: u64) {
        self.begin_journey(id, Aim::Room(zone.to_owned()), request_id, now);
    }
    pub(super) fn begin_journey(&mut self, id: &str, aim: Aim, request_id: Option<String>, now: u64) {
        self.stop_travel(id, false);
        let name = match &aim {
            Aim::Person(target) => self.target(target).map(|p| p.name().to_owned()).filter(|n| !n.is_empty()),
            _ => None,
        };
        let mut j = Journey {
            aim,
            name,
            request_id,
            started: now,
            patience: now.saturating_add(SEARCH_PATIENCE_MS),
            retry: Some(now),
            pending: None,
            person_at: None,
            announced: None,
            destination: None,
            destination_seat: None,
            walk: None,
            speed_mps: 0.,
            held_up: 0,
            freed: false,
        };
        if let Some(reason) = j.refusal(self, id) {
            self.tell(id, j.notice(JourneyStatus::Refused(reason)));
            return;
        }
        if matches!(j.aim, Aim::Seat { .. } | Aim::Restroom | Aim::Room(_) | Aim::Desk(_)) && self.people[id].mount.driving() && !self.exit_vehicle(id) {
            self.tell(id, j.notice(JourneyStatus::Refused("in-the-way")));
            return;
        }
        j.search(self, id, now);
        if let Some(p) = self.people.get_mut(id) {
            p.travel = Some(Travel::Journey(j));
        }
    }

    fn taken(&self, id: &str) -> Vec<Position> {
        self.people.iter().filter(|(other, p)| other.as_str() != id && p.online()).map(|(_, p)| p.reserved()).collect()
    }
}

impl Journey {
    pub(super) fn invalidate_search(&mut self, now: u64) {
        if self.pending.take().is_some() {
            self.retry = Some(now);
        }
    }
    pub(super) fn desk_zone(&self) -> Option<&str> {
        match &self.aim {
            Aim::Desk(zone) => Some(zone),
            _ => None,
        }
    }
    pub(super) fn map_changed(&mut self, old: &FinishedMap, next: &FinishedMap, now: u64) {
        let pending = self.pending.take().is_some();
        if pending || self.walk.is_none() {
            self.retry = Some(now);
        }
        if let Some(walk) = &mut self.walk {
            walk.static_changed = true;
        }
        if let Aim::Seat { seat, .. } = &mut self.aim {
            *seat = seat.and_then(|i| old.seats.get(i)).and_then(|s| next.seats.iter().position(|n| n.id == s.id));
        }
        self.destination_seat = self.destination_seat.and_then(|i| old.seats.get(i)).and_then(|s| next.seats.iter().position(|n| n.id == s.id));
    }
    pub fn target(&self) -> Option<&str> {
        match &self.aim {
            Aim::Person(other) => Some(other),
            _ => None,
        }
    }
    pub fn destination(&self) -> Option<Position> {
        self.destination
    }
    pub fn speed(&self) -> Option<f64> {
        self.walk.as_ref().map(|_| self.speed_mps)
    }
    pub fn notice(&self, status: JourneyStatus) -> Notice {
        let aim = match self.aim {
            Aim::Place { .. } => "place",
            Aim::Person(_) => "person",
            Aim::Room(_) => "room",
            Aim::Desk(_) => "desk",
            Aim::Restroom => "restroom",
            Aim::Seat { .. } => "seat",
        };
        Notice::Journey { aim, name: self.name.clone(), request_id: self.request_id.clone(), status }
    }

    fn refusal(&self, world: &World, id: &str) -> Option<&'static str> {
        let destination_zone = match &self.aim {
            Aim::Place { at, .. } => zone_at(*at, &world.map.zones, None),
            Aim::Person(other) => world.target(other).and_then(|p| zone_at(p.position, &world.map.zones, None)),
            Aim::Seat { seat: Some(index), .. } => world.map.seats.get(*index).and_then(|s| zone_at(s.prop, &world.map.zones, None)),
            Aim::Room(zone) | Aim::Desk(zone) => world.map.zones.iter().find(|z| z.id == *zone),
            _ => None,
        };
        if let Some(zone) = destination_zone
            && !world.room_may_enter(id, &zone.id)
            && zone_at(world.people[id].position, &world.map.zones, None).is_none_or(|current| current.id != zone.id)
        {
            return Some("locked");
        }
        match &self.aim {
            Aim::Desk(room) if world.map.zone_owners.get(room).and_then(|o| o.as_deref()) != Some(world.people[id].profile.username.as_str()) => Some("no-way"),
            Aim::Room(room) | Aim::Desk(room) if !world.map.zones.iter().any(|z| &z.id == room) => Some("no-way"),
            Aim::Person(other) if id == other || world.target(other).is_none() => Some("person-left"),
            Aim::Seat { seat: None, known_prop: false } => Some("seat-taken"),
            Aim::Restroom if world.people[id].profile.status != "toilet" || world.map.restrooms.is_empty() => Some("no-way"),
            _ => None,
        }
    }

    fn search(&mut self, world: &mut World, id: &str, now: u64) {
        let Some(p) = world.people.get_mut(id) else { return };
        if !p.admit_search(now) {
            self.retry = Some(p.next_search_ms);
            return;
        }
        let start = p.position;
        let driver = p.mount.driver();
        let goal = match &self.aim {
            Aim::Place { at, .. } => Goal::Place(*at),
            Aim::Restroom => Goal::Restroom,
            Aim::Room(room) | Aim::Desk(room) => {
                let Some(index) = world.map.zones.iter().position(|z| &z.id == room) else { return };
                if matches!(self.aim, Aim::Desk(_)) { Goal::Desk(index) } else { Goal::Room(index) }
            }
            Aim::Seat { seat: None, .. } => Goal::UnmatchedSeat,
            Aim::Seat { seat: Some(index), .. } => {
                let Some(s) = world.map.seats.get(*index) else { return };
                Goal::Seat { prop: s.prop, approaches: s.approaches(), occupied: world.occupied(id, &s.id) }
            }
            Aim::Person(other) => {
                let at = world.people[other].position;
                self.person_at = Some(at);
                Goal::Beside(at)
            }
        };
        let recovery =
            (!self.freed && driver.is_none()).then(|| world.people.iter().filter(|(other, _)| other.as_str() != id).map(|(_, p)| p.position).collect());
        self.pending = world
            .searches
            .submit(
                &world.map,
                id,
                Request {
                    occupied_seats: world.occupied_seat_indices(id),
                    driver,
                    overlay: world.vehicles.grid.clone(),
                    access: world.people[id].access.clone(),
                    revision: world.vehicles.revision,
                    start,
                    goal,
                    follow: false,
                    taken: world.taken(id),
                    recovery,
                    adjust: None,
                },
            )
            .ok();
        self.retry = self.pending.is_none().then(|| now.saturating_add(SEARCH_RETRY_MS));
    }

    fn accept(&mut self, world: &mut World, id: &str, route: Route, length: f64, now: u64) {
        let at = world.people[id].position;
        let dest = route.destination;
        if !matches!(self.aim, Aim::Seat { .. })
            && route.seat.is_none()
            && world.people.iter().any(|(other, p)| other != id && p.online() && distance(p.reserved(), dest) < PERSON_SPACING_M)
        {
            // Simultaneous searches can reserve the same place. Only the last
            // segment changes. Try nearby spots off the actor, then recheck.
            let goal = self.person_at.map_or(Goal::Place(dest), Goal::Beside);
            self.pending = world
                .searches
                .submit(
                    &world.map,
                    id,
                    Request {
                        occupied_seats: world.occupied_seat_indices(id),
                        driver: world.people[id].mount.driver(),
                        overlay: world.vehicles.grid.clone(),
                        access: world.people[id].access.clone(),
                        revision: world.vehicles.revision,
                        start: at,
                        goal,
                        taken: world.taken(id),
                        follow: false,
                        recovery: None,
                        adjust: Some(route),
                    },
                )
                .ok();
            if self.pending.is_none() {
                self.retry = Some(now.saturating_add(SEARCH_RETRY_MS));
            }
            return;
        }
        if matches!(self.aim, Aim::Restroom) && !world.map.restrooms.iter().any(|r| (dest.x - r.x).abs() < r.width / 2. && (dest.z - r.z).abs() < r.depth / 2.)
        {
            self.retry = Some(now.saturating_add(SEARCH_RETRY_MS));
            return;
        }
        let Some(player) = world.people.get_mut(id) else { return };
        player.signals.stand_for_movement();
        player.input = None;
        player.sitting = None;
        player.riding_horse =
            !player.mount.driving() && !matches!(self.aim, Aim::Restroom) && (matches!(self.aim, Aim::Place { .. }) || length >= HORSE_ROUTE_MIN_M);
        let usual = world.vehicles.rules(&world.map, player.mount.driver(), false, false).speed_mps;
        self.speed_mps = match self.aim {
            _ if player.mount.driving() => usual,
            _ if player.riding_horse => usual * HORSE_FACTOR,
            Aim::Restroom => usual,
            _ => (length / LONG_WALK_S).clamp(usual, usual * FASTEST_WALK_FACTOR),
        };
        if matches!(self.aim, Aim::Place { double: true, .. }) {
            self.speed_mps *= DOUBLE_CLICK_FACTOR;
        }
        self.walk = Some(Walk::new(route.points, world.vehicles.revision));
        self.destination = Some(dest);
        self.destination_seat = route.seat;
        if self.announced.is_none_or(|old| distance(old, dest) > DESTINATION_CHANGED_M) {
            self.announced = Some(dest);
            let seq = player.last_move_seq;
            world.tell(id, self.notice(JourneyStatus::Started(dest, seq)));
        }
    }

    fn arrived(&self, world: &mut World, id: &str) -> bool {
        if let Some(other) = self.target() {
            let target = world.people[other].position;
            let Some(before) = self.person_at else { return false };
            let Some(p) = world.people.get_mut(id) else { return false };
            let room = |at| zone_at(at, &world.map.zones, None).map(|z| &z.id);
            if room(target) != room(before)
                || (room(target).is_none()
                    && distance(before, target) > ARRIVAL_TOLERANCE_M
                    && distance(p.position, target) > world.map.farthest_talk_m + ARRIVAL_TOLERANCE_M)
            {
                return false;
            }
            p.rotation = (target.x - p.position.x).atan2(target.z - p.position.z);
        }
        true
    }

    fn stand(&mut self, person: &mut super::Person, now: u64) {
        if self.walk.take().is_some() {
            self.patience = now.saturating_add(SEARCH_PATIENCE_MS);
        }
        self.destination = None;
        person.riding_horse = false;
    }

    fn advance(&mut self, world: &mut World, id: &str, now: u64) -> Option<JourneyStatus> {
        if let Some(reason) = self.refusal(world, id) {
            return Some(JourneyStatus::Refused(reason));
        }
        if now.saturating_sub(self.started) > JOURNEY_MAX_MS || (self.walk.is_none() && now >= self.patience) {
            return Some(JourneyStatus::Refused("busy"));
        }
        if let Some(answer) = self.pending.as_mut().and_then(|job| world.poll_route(id, job)) {
            self.pending = None;
            let moved = self.target().zip(self.person_at).is_some_and(|(other, before)| distance(world.people[other].position, before) > PERSON_MOVED_M);
            match answer {
                Answer::Found(route, length) => self.accept(world, id, route, length, now),
                Answer::Blocked => {
                    self.stand(world.people.get_mut(id)?, now);
                    self.retry = Some(now.saturating_add(SEARCH_RETRY_MS));
                }
                _ if moved => self.retry = Some(now),
                Answer::Refused(_) if world.people[id].mount.driving() => {
                    if !world.exit_vehicle(id) {
                        return Some(JourneyStatus::Refused("in-the-way"));
                    }
                    if let Some(p) = world.people.get_mut(id) {
                        self.stand(p, now);
                    }
                    self.retry = Some(now.saturating_add(SEARCH_RETRY_MS));
                }
                Answer::Refused(reason) => return Some(JourneyStatus::Refused(reason.as_str())),
                Answer::Retry | Answer::Unavailable => self.retry = Some(now.saturating_add(SEARCH_RETRY_MS)),
                Answer::Free(place) => {
                    let mut rules = world.vehicles.rules(&world.map, None, false, false);
                    rules.access = &world.people[id].access;
                    if rules.is_walkable(place) && world.people.iter().all(|(other, p)| other == id || distance(p.position, place) >= PERSON_SPACING_M) {
                        world.people.get_mut(id)?.position = place;
                        if world.people[id].sitting.is_none() {
                            world.tell(id, Notice::MovedAside("shut-in"));
                        }
                        self.freed = true;
                    }
                    self.retry = Some(now.saturating_add(SEARCH_RETRY_MS));
                }
            }
        }
        if self.walk.as_mut().is_some_and(|walk| world.blocked_way(id, walk)) {
            if let Some(p) = world.people.get_mut(id) {
                self.stand(p, now);
            }
            if self.pending.is_none() {
                self.retry = Some(now);
            }
        }
        if let Some(walk) = &mut self.walk {
            let mut rules = world.vehicles.rules(&world.map, world.people[id].mount.driver(), false, false);
            rules.speed_mps = self.speed_mps;
            let access = world.people[id].access.clone();
            rules.access = &access;
            let player = world.people.get_mut(id)?;
            player.input = None;
            let step = walk.advance(player, rules);
            if !matches!(step, Step::Walking) {
                self.stand(player, now);
                if matches!(step, Step::HeldUp) {
                    self.held_up += 1;
                    if self.held_up > MAX_HELD_UP_COUNT {
                        return Some(JourneyStatus::Refused("in-the-way"));
                    }
                    if self.pending.is_none() {
                        self.retry = Some(now);
                    }
                } else if self.pending.is_none() && self.retry.is_none() {
                    if let Aim::Seat { seat: Some(index), .. } = self.aim
                        && !world.take_seat(id, index)
                    {
                        return Some(JourneyStatus::Refused("seat-taken"));
                    }
                    if matches!(self.aim, Aim::Desk(_))
                        && let Some(index) = self.destination_seat
                        && !world.take_seat(id, index)
                    {
                        return Some(JourneyStatus::Refused("seat-taken"));
                    }
                    if self.arrived(world, id) {
                        return Some(JourneyStatus::Arrived(world.people[id].position));
                    }
                    self.retry = Some(now);
                }
            }
        }
        // A person who walked on can need another search even on the tick
        // their previous route arrived. Keep walking during that search.
        if self.pending.is_none()
            && self.retry.map_or_else(
                || self.target().zip(self.person_at).is_some_and(|(other, before)| distance(world.people[other].position, before) > PERSON_MOVED_M),
                |due| now >= due,
            )
        {
            self.search(world, id, now);
        }
        None
    }

    pub fn tick(&mut self, world: &mut World, id: &str, now: u64) -> bool {
        if let Some(status) = self.advance(world, id, now) {
            world.tell(id, self.notice(status));
            return false;
        }
        true
    }
}

// journeys.ts spotBeside: keep the same voice room and hearing range.
pub(super) fn adjust_spot(map: &FinishedMap, request: &Request, route: &Route, cancelled: &dyn Fn() -> bool) -> Option<Route> {
    let dest = route.destination;
    let room = |at| zone_at(at, &map.zones, None).map(|z| &z.id);
    let original = room(dest);
    let prefix = &route.points[..route.points.len().saturating_sub(1)];
    let from = prefix.last().copied().unwrap_or(request.start);
    let mut rules = super::vehicles::travel_rules(map, request.overlay.as_deref(), request.driver, false, false);
    rules.access = &request.access;
    let mut reach = SPOT_STEP_M;
    while reach <= SPOT_REACH_M {
        let count = (std::f64::consts::TAU * reach / SPOT_STEP_M).ceil() as usize;
        for i in 0..count {
            if cancelled() {
                return None;
            }
            let angle = i as f64 / count as f64 * std::f64::consts::TAU;
            let at = Position { x: dest.x + angle.cos() * reach, z: dest.z + angle.sin() * reach };
            if original.is_none() && matches!(request.goal, Goal::Beside(person) if distance(at,person)>map.farthest_talk_m) {
                continue;
            }
            if request.taken.iter().all(|&p| distance(p, at) >= PERSON_SPACING_M)
                && room(at) == original
                && walkable_length(from, &[at], &rules, cancelled).is_some()
            {
                let mut points = prefix.to_vec();
                points.push(at);
                return Some(Route { points, destination: at, seat: route.seat });
            }
        }
        reach += SPOT_STEP_M;
    }
    None
}
