//! Process-wide worker budget from routeSearchPool.ts. The actor owns the
//! only receiver for each request. Replacing the intent drops that receiver.
use super::{
    FinishedMap,
    progress::{Rejoin, rejoin, walkable_length},
    vehicles::travel_rules,
};
use office_rules::{
    Position,
    collision::{Blocker, BlockerGrid, World as Rules},
    routes::{Goal, Problem, Route, RouteMap},
};
use std::{
    collections::{HashMap, HashSet, VecDeque},
    sync::{
        Arc, Condvar, LazyLock, Mutex, OnceLock, Weak,
        atomic::{AtomicBool, AtomicU64, Ordering},
    },
    time::{Duration, Instant},
};
use tokio::sync::oneshot;

const WORKERS: usize = 2;
const MAX_QUEUED: usize = 512;
const MAX_SNAPSHOTS: usize = 64;
const MAX_ROOM_QUEUED: usize = 256;
const GRID_TIMEOUT: Duration = Duration::from_secs(30);
const SEARCH_TIMEOUT: Duration = Duration::from_secs(2);
const PRIORITIES: [usize; 4] = [0, 0, 1, 0];
static NEXT_ROOM: AtomicU64 = AtomicU64::new(1);
static POOL: LazyLock<Pool> = LazyLock::new(|| {
    let pool = Pool::default();
    for _ in 0..WORKERS {
        std::thread::spawn(worker);
    }
    pool
});

#[derive(Default)]
struct Pool {
    queue: Mutex<Queue>,
    ready: Condvar,
    grids: Mutex<GridCache>,
}

// Only the cache and outstanding jobs keep fine grids alive. A cache miss
// allocates an empty slot. The workers fill it without holding either lock.
#[derive(Default)]
struct GridCache(VecDeque<(u64, Arc<Grids>)>);
// Driver clearance changes static walkability too. Each radius is prepared
// lazily and shared by every search, independent of the moving overlay.
type Grids = [OnceLock<RouteMap>; 2];
pub(super) struct RetiredGrid {
    _grid: Arc<Grids>,
}

impl GridCache {
    fn remove(&mut self, room: u64) -> Option<Arc<Grids>> {
        let index = self.0.iter().position(|entry| entry.0 == room)?;
        self.0.remove(index).map(|entry| entry.1)
    }
    fn install(&mut self, room: u64, grid: Arc<Grids>) -> Option<Arc<Grids>> {
        let old = self.remove(room).or_else(|| if self.0.len() == MAX_SNAPSHOTS { self.0.pop_front().map(|entry| entry.1) } else { None });
        self.0.push_back((room, grid));
        old
    }
}

#[derive(Default)]
struct Queue {
    by_priority: [VecDeque<RoomJobs>; 2],
    cursor: usize,
    counts: HashMap<u64, usize>,
    outstanding: HashSet<(u64, String)>,
    queued: usize,
}
struct RoomJobs {
    room: u64,
    jobs: VecDeque<Job>,
}

#[derive(Debug, PartialEq, Eq)]
pub(super) enum SubmitError {
    PreviousJob,
    Full,
}

impl Queue {
    fn push(&mut self, job: Job) -> Result<(), SubmitError> {
        let room = job.key.0;
        if self.outstanding.contains(&job.key) {
            return Err(SubmitError::PreviousJob);
        }
        if self.queued >= MAX_QUEUED || self.counts.get(&room).copied().unwrap_or(0) >= MAX_ROOM_QUEUED {
            return Err(SubmitError::Full);
        }
        self.outstanding.insert(job.key.clone());
        self.queued += 1;
        *self.counts.entry(room).or_default() += 1;
        let rooms = &mut self.by_priority[job.request.follow as usize];
        if let Some(bucket) = rooms.iter_mut().find(|b| b.room == room) {
            bucket.jobs.push_back(job);
        } else {
            rooms.push_back(RoomJobs { room, jobs: VecDeque::from([job]) });
        }
        Ok(())
    }

    fn dequeued(&mut self, room: u64) {
        self.queued -= 1;
        let count = self.counts.get_mut(&room).unwrap();
        *count -= 1;
        if *count == 0 {
            self.counts.remove(&room);
        }
    }

    fn pop(&mut self) -> Option<Job> {
        while self.queued > 0 {
            let rooms = &mut self.by_priority[PRIORITIES[self.cursor]];
            self.cursor = (self.cursor + 1) % PRIORITIES.len();
            let Some(mut bucket) = rooms.pop_front() else { continue };
            let job = bucket.jobs.pop_front()?;
            if !bucket.jobs.is_empty() {
                rooms.push_back(bucket);
            }
            self.dequeued(job.key.0);
            return Some(job);
        }
        None
    }

    fn cancel(&mut self, flag: &Arc<AtomicBool>) -> Option<Job> {
        for rooms in &mut self.by_priority {
            for i in 0..rooms.len() {
                if let Some(j) = rooms[i].jobs.iter().position(|job| Arc::ptr_eq(flag, &job.cancel)) {
                    let job = rooms[i].jobs.remove(j)?;
                    if rooms[i].jobs.is_empty() {
                        rooms.remove(i);
                    }
                    self.dequeued(job.key.0);
                    self.outstanding.remove(&job.key);
                    return Some(job);
                }
            }
        }
        None
    }
}

pub(super) struct Searches {
    room: u64,
    geometry: Weak<FinishedMap>,
    grid: Weak<Grids>,
    pub(super) search_timeout: Duration,
    // Optional non-blocking observation for the ignored release timing test.
    pub timings: Option<std::sync::mpsc::SyncSender<(Duration, Duration)>>,
    #[cfg(test)]
    manual: Option<Queue>,
}

impl Default for Searches {
    fn default() -> Self {
        Self {
            geometry: Weak::new(),
            room: NEXT_ROOM.fetch_add(1, Ordering::Relaxed),
            grid: Weak::new(),
            search_timeout: SEARCH_TIMEOUT,
            timings: None,
            #[cfg(test)]
            manual: None,
        }
    }
}

pub(super) struct Request {
    pub start: Position,
    pub occupied_seats: Vec<usize>,
    pub driver: Option<usize>,
    pub overlay: Option<Arc<BlockerGrid>>,
    pub access: Arc<[Blocker]>,
    pub revision: u64,
    pub goal: Goal,
    pub taken: Vec<Position>,
    pub follow: bool,
    pub adjust: Option<Route>,
    pub recovery: Option<Vec<Position>>,
}

struct Job {
    key: (u64, String),
    map: Arc<FinishedMap>,
    grid: Arc<Grids>,
    request: Request,
    cancel: Arc<AtomicBool>,
    reply: oneshot::Sender<Answer>,
    submitted: Instant,
    search_timeout: Duration,
    timings: Option<std::sync::mpsc::SyncSender<(Duration, Duration)>>,
}

pub(super) enum Answer {
    Found(Route, f64),
    Refused(Problem),
    Free(Position),
    Blocked,
    Retry,
    Unavailable,
}

impl Job {
    fn run(&self) -> Answer {
        let map = &self.map;
        let r = &self.request;
        let mut rules = travel_rules(map, r.overlay.as_deref(), r.driver, false, false);
        rules.access = &r.access;
        let cache = &self.grid[usize::from(r.driver.is_some())];
        // Cold map preparation has a separate budget. Concurrent first jobs
        // can build independently. Only a complete grid becomes visible.
        if cache.get().is_none() {
            let until = Instant::now() + GRID_TIMEOUT;
            let stop = || self.cancel.load(Ordering::Relaxed) || Instant::now() >= until;
            let Some(grid) = RouteMap::build(&Rules { moving: None, access: &[], own_vehicle: None, ..rules }, &map.zones, &map.restrooms, &stop) else {
                return Answer::Unavailable;
            };
            let seats = map
                .seats
                .iter()
                .enumerate()
                .map(|(index, seat)| office_rules::routes::RoomSeat { index, prop: seat.prop, approaches: seat.approaches(), bed: seat.bed })
                .collect();
            let _ = cache.set(grid.with_room_seats(seats));
        }
        let Some(grid) = cache.get() else { return Answer::Unavailable };
        let until = Instant::now() + self.search_timeout;
        let cancelled = || self.cancel.load(Ordering::Relaxed) || Instant::now() >= until;
        if cancelled() {
            return Answer::Unavailable;
        }
        let result = if let Some(route) = &r.adjust {
            super::journeys::adjust_spot(map, r, route, &cancelled).ok_or(Problem::Cancelled)
        } else {
            grid.search_with_seats(&rules, &map.ghost, r.start, r.goal, &r.taken, &r.occupied_seats, map.full_volume_m, map.farthest_talk_m, &cancelled)
        };
        let answer = match result {
            Ok(route) => walkable_length(r.start, &route.points, &rules, &cancelled).map_or(Answer::Blocked, |length| Answer::Found(route, length)),
            Err(Problem::Cancelled) => Answer::Retry,
            Err(Problem::ShutIn) => r
                .recovery
                .as_ref()
                .and_then(|others| map.free_place_near(r.start, others, rules, &cancelled))
                .map_or(Answer::Refused(Problem::ShutIn), Answer::Free),
            Err(reason) => Answer::Refused(reason),
        };
        if cancelled() { Answer::Unavailable } else { answer }
    }
}

fn worker() {
    loop {
        let job = {
            let mut queue = POOL.queue.lock().unwrap();
            while queue.queued == 0 {
                queue = POOL.ready.wait(queue).unwrap();
            }
            queue.pop().unwrap()
        };
        let started = Instant::now();
        let result = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| job.run())).unwrap_or(Answer::Unavailable);
        if let Some(tx) = job.timings {
            let _ = tx.try_send((started - job.submitted, started.elapsed()));
        }
        POOL.queue.lock().unwrap().outstanding.remove(&job.key);
        let _ = job.reply.send(result);
    }
}

pub(super) struct Pending {
    pub revision: u64,
    start: Position,
    map: Weak<FinishedMap>,
    cancel: Option<Arc<AtomicBool>>,
    reply: oneshot::Receiver<Answer>,
}

impl Drop for Searches {
    fn drop(&mut self) {
        if self.grid.strong_count() > 0 {
            let removed = POOL.grids.lock().unwrap().remove(self.room);
            drop(removed);
        }
    }
}

impl Searches {
    pub(super) fn retire_grid(&mut self) -> Option<RetiredGrid> {
        self.geometry = Weak::new();
        self.grid = Weak::new();
        POOL.grids.lock().ok().and_then(|mut grids| grids.remove(self.room)).map(|grid| RetiredGrid { _grid: grid })
    }
    fn grid(&mut self, map: &Arc<FinishedMap>) -> Arc<Grids> {
        if self.geometry.as_ptr() == Arc::as_ptr(map)
            && let Some(grid) = self.grid.upgrade()
        {
            return grid;
        }
        let grid = Arc::new(Grids::default());
        self.grid = Arc::downgrade(&grid);
        self.geometry = Arc::downgrade(map);
        let evicted = POOL.grids.lock().unwrap().install(self.room, grid.clone());
        drop(evicted);
        grid
    }
    pub fn submit(&mut self, map: &Arc<FinishedMap>, id: &str, request: Request) -> Result<Pending, SubmitError> {
        let (reply, rx) = oneshot::channel();
        let cancel = Arc::new(AtomicBool::new(false));
        let start = request.start;
        let revision = request.revision;
        let job = Job {
            key: (self.room, id.to_owned()),
            map: map.clone(),
            grid: self.grid(map),
            request,
            cancel: cancel.clone(),
            reply,
            submitted: Instant::now(),
            search_timeout: self.search_timeout,
            timings: self.timings.clone(),
        };
        let pending = || Pending { revision, start, map: Arc::downgrade(map), cancel: Some(cancel), reply: rx };
        #[cfg(test)]
        if let Some(queue) = &mut self.manual {
            queue.push(job)?;
            return Ok(pending());
        }
        POOL.queue.lock().unwrap().push(job)?;
        POOL.ready.notify_one();
        Ok(pending())
    }
}

impl Pending {
    pub fn poll(&mut self, map: &Arc<FinishedMap>, at: Position, rules: Rules) -> Option<Answer> {
        if self.map.as_ptr() != Arc::as_ptr(map) {
            return Some(Answer::Retry);
        }
        let answer = match self.reply.try_recv() {
            Err(oneshot::error::TryRecvError::Empty) => return None,
            Err(oneshot::error::TryRecvError::Closed) => Answer::Unavailable,
            Ok(answer) => answer,
        };
        self.cancel = None;
        if at == self.start {
            return Some(answer);
        }
        // Refusals and shut-in recovery apply only at the old start. An
        // ordinary or adjusted route can still be used from the current one.
        let Answer::Found(mut route, length) = answer else { return Some(Answer::Retry) };
        Some(match rejoin(self.start, at, &mut route.points, length, &rules) {
            Rejoin::Clear(length) => Answer::Found(route, length),
            Rejoin::Blocked => Answer::Blocked,
            Rejoin::TooFar => Answer::Retry,
        })
    }
}

impl Drop for Pending {
    fn drop(&mut self) {
        if let Some(flag) = self.cancel.take() {
            flag.store(true, Ordering::Relaxed);
            // Release the map outside the queue lock if this was its last owner.
            let removed = POOL.queue.lock().unwrap().cancel(&flag);
            drop(removed);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    // These tests advance the worker and room clocks separately. Pop the job
    // before cancellation to simulate work already running on another thread.
    impl Searches {
        pub(in crate::world) fn manual_worker(&mut self) {
            self.manual = Some(Queue::default());
        }

        pub(in crate::world) fn start_job(&mut self) -> Option<impl FnOnce(&mut Self) + use<>> {
            let job = self.manual.as_mut()?.pop()?;
            Some(move |searches: &mut Self| {
                let answer = job.run();
                assert!(searches.manual.as_mut().unwrap().outstanding.remove(&job.key));
                let _ = job.reply.send(answer);
            })
        }
    }

    fn map() -> Arc<FinishedMap> {
        let data = serde_json::from_str(include_str!("../../tests/finished-map.json")).unwrap();
        Arc::new(FinishedMap::parse(&data).unwrap())
    }

    fn job(map: &Arc<FinishedMap>, room: u64, session: usize, follow: bool) -> Job {
        let start = Position { x: 0., z: 0. };
        Job {
            key: (room, session.to_string()),
            map: map.clone(),
            grid: Arc::default(),
            request: Request {
                occupied_seats: vec![],
                access: Arc::default(),
                driver: None,
                overlay: None,
                revision: 0,
                start,
                goal: Goal::Place(start),
                follow,
                taken: vec![],
                recovery: None,
                adjust: None,
            },
            cancel: Arc::default(),
            reply: oneshot::channel().0,
            submitted: Instant::now(),
            search_timeout: SEARCH_TIMEOUT,
            timings: None,
        }
    }

    #[test]
    fn snapshot_capacity_bounds_idle_grids_and_replacement_discards_the_old_grid() {
        let mut grids = GridCache::default();
        let first = Arc::new(Grids::default());
        grids.install(0, first.clone());
        for room in 1..MAX_SNAPSHOTS as u64 {
            assert!(grids.install(room, Arc::default()).is_none());
        }
        assert!(Arc::ptr_eq(&first, &grids.install(MAX_SNAPSHOTS as u64, Arc::default()).unwrap()));
        let next = Arc::new(Grids::default());
        assert!(grids.install(1, next.clone()).is_some());
        assert_eq!(grids.0.len(), MAX_SNAPSHOTS);
        assert!(Arc::ptr_eq(&next, &grids.remove(1).unwrap()));
    }

    #[test]
    fn queue_rotates_rooms_weights_interactive_and_limits_running_sessions() {
        let map = map();
        let mut queue = Queue::default();
        for (room, session, follow) in [(1, 1, false), (1, 2, false), (1, 3, false), (1, 4, true), (2, 1, false)] {
            queue.push(job(&map, room, session, follow)).unwrap();
        }
        let first = queue.pop().unwrap();
        assert_eq!(first.key, (1, "1".into()));
        // Active work counts even when the front of the room queue changes.
        for _ in 0..1000 {
            assert_eq!(queue.push(job(&map, 1, 1, true)), Err(SubmitError::PreviousJob));
        }
        assert_eq!(queue.pop().unwrap().key, (2, "1".into()));
        assert!(queue.pop().unwrap().request.follow);
        assert_eq!(queue.pop().unwrap().key, (1, "2".into()));
        assert_eq!(queue.pop().unwrap().key, (1, "3".into()));
        assert!(queue.pop().is_none());
    }

    #[test]
    fn cancellation_returns_global_room_and_session_capacity_by_job_identity() {
        let map = map();
        let mut queue = Queue::default();
        let mut flag = None;
        for room in [1, 2] {
            for session in 0..MAX_ROOM_QUEUED {
                let work = job(&map, room, session, session % 2 == 0);
                if room == 1 && session == 5 {
                    flag = Some(work.cancel.clone());
                }
                queue.push(work).unwrap();
            }
            assert_eq!(queue.push(job(&map, room, 999, false)), Err(SubmitError::Full));
        }
        assert_eq!(queue.queued, MAX_QUEUED);
        assert_eq!(queue.push(job(&map, 3, 1, true)), Err(SubmitError::Full));
        let removed = queue.cancel(&flag.unwrap()).unwrap();
        assert_eq!(removed.key, (1, "5".into()));
        queue.push(job(&map, 1, 5, true)).unwrap();
        assert_eq!(queue.queued, MAX_QUEUED);
    }

    #[test]
    fn completed_answer_for_an_old_map_is_stale_even_if_already_in_the_mailbox() {
        let map = map();
        let other = Arc::new((*map).clone());
        let start = Position { x: 1., z: 1. };
        let (tx, reply) = oneshot::channel();
        assert!(tx.send(Answer::Found(Route { points: vec![start], destination: start, seat: None }, 0.)).is_ok());
        let mut pending = Pending { revision: 0, start, map: Arc::downgrade(&map), reply, cancel: None };
        assert!(matches!(pending.poll(&other, start, other.rules(false, false)), Some(Answer::Retry)));
    }

    #[test]
    fn long_link_rejoins_ahead_and_counts_the_remaining_corners_once() {
        let map = map();
        let start = Position { x: -24., z: 6. };
        let at = Position { x: -8., z: 6. };
        let destination = Position { x: 24., z: 9. };
        let points = vec![Position { x: 24., z: 6. }, destination];
        let (tx, reply) = oneshot::channel();
        let mut pending = Pending { revision: 0, start, map: Arc::downgrade(&map), reply, cancel: None };
        assert!(pending.poll(&map, at, map.rules(false, false)).is_none());
        assert!(tx.send(Answer::Found(Route { points, destination, seat: None }, 51.)).is_ok());
        let Some(Answer::Found(route, length)) = pending.poll(&map, at, map.rules(false, false)) else { panic!("expected a route") };
        assert!((length - 35.).abs() < 1e-9);
        assert!(route.points[0].x > at.x && route.points[0].x - at.x <= 12.8);
        assert_eq!(route.points.last(), Some(&destination));
    }

    #[test]
    fn an_out_of_budget_link_requests_a_fresh_route_without_reporting_a_blockage() {
        let map = map();
        let start = Position { x: -20., z: 6. };
        let destination = Position { x: 20., z: 6. };
        let (tx, reply) = oneshot::channel();
        let mut pending = Pending { revision: 0, start, map: Arc::downgrade(&map), reply, cancel: None };
        assert!(tx.send(Answer::Found(Route { points: vec![destination], destination, seat: None }, 40.)).is_ok());
        assert!(matches!(pending.poll(&map, Position { x: -20., z: 25. }, map.rules(false, false)), Some(Answer::Retry)));
    }
}
