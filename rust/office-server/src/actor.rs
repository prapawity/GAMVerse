//! The office task owns both the session table and simulation. Checks are ordered within
//! an office. While PostgreSQL is busy the same task still accepts input and ticks.
use crate::{
    admission::Refusal,
    config::{QUERY_TIMEOUT, Settings},
    database::{self, Accounts},
    line, log, map, now_ms,
    room::{Input, Opening, Room},
};
use axum::body::Bytes;
use deadpool_postgres::Pool;
use office_server::world::{TICK_INTERVAL_MS, World};
use serde_json::{Value, json};
use std::{sync::Arc, time::Duration};
use tokio::{
    sync::{mpsc, oneshot, watch},
    task::{JoinHandle, JoinSet},
    time::{self, MissedTickBehavior},
};
use uuid::Uuid;

const IDLE_MS: u64 = 15_000;
const ACCESS_INTERVAL_MS: u64 = 15_000;
const RETRY_MS: u64 = 3_000;
const STATUS_INTERVAL_MS: u64 = 1_000;
const RETURN_TIMEOUT: Duration = Duration::from_secs(3);
const ACTIVITY_QUEUE: usize = 256;
const INPUT_QUEUE: usize = 2048;
const CONTROL_QUEUE: usize = 256;

#[derive(Clone)]
pub struct Handle {
    pub office: Uuid,
    pub id: String,
    pub inputs: mpsc::Sender<Input>,
    pub controls: mpsc::Sender<Command>,
}

pub enum Command {
    Enter(Opening, oneshot::Sender<Result<String, Refusal>>),
    Check(String, oneshot::Sender<bool>),
    Kick(String, oneshot::Sender<usize>),
    Count(oneshot::Sender<usize>),
    People(oneshot::Sender<Value>),
    Map(String, oneshot::Sender<Option<Bytes>>),
    Close(line::End, oneshot::Sender<()>),
}

pub fn start(tasks: &mut JoinSet<()>, office: Uuid, settings: Arc<Settings>, pool: Pool, mut stop: watch::Receiver<bool>) -> Handle {
    let (inputs, events) = mpsc::channel(INPUT_QUEUE);
    let (controls, commands) = mpsc::channel(CONTROL_QUEUE);
    let id = Uuid::new_v4().to_string();
    let handle = Handle { office, id: id.clone(), inputs, controls };
    tasks.spawn(async move {
        let loaded = tokio::select! {
            _ = stop.wait_for(|stopping| *stopping) => return,
            result = map::load(&settings, office) => result,
        };
        let Ok((map, geometry)) = loaded else {
            log("error", "office.map.read.failed", json!({"officeId":office.to_string()}));
            return;
        };
        let (activity, mut records) = mpsc::channel::<database::Activity>(ACTIVITY_QUEUE);
        let db = pool.clone();
        let writer = tokio::spawn(async move {
            while let Some((user, kind, location)) = records.recv().await {
                if !matches!(time::timeout(QUERY_TIMEOUT, database::activity(&db, office, &user, kind, location.as_deref())).await, Ok(Ok(()))) {
                    log("error", "office.activity.failed", json!({"officeId":office.to_string()}));
                }
            }
        });
        let epoch_ms =
            std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| (d.as_millis() as u64).saturating_sub(now_ms())).unwrap_or_default();
        let mut room = Room { office, id, epoch_ms, seats: Default::default(), world: World::new(geometry), map, activity, capacity: settings.capacity };
        let fields = json!({"roomId":room.id,"officeId":office.to_string(),"capacity":room.capacity});
        log("info", "office.room.created", fields.clone());
        let end = run(&mut room, pool, stop, commands, events).await;
        dispose(room, end, writer).await;
        log("info", "office.room.disposed", fields);
    });
    handle
}

pub(crate) async fn dispose(mut room: Room, end: line::End, writer: JoinHandle<()>) {
    room.close(end).await;
    let office = room.office;
    drop(room); // Close the sole sender so the writer drains and exits.
    if writer.await.is_err() {
        log("error", "office.activity.failed", json!({"officeId":office.to_string()}));
    }
}

enum Check {
    MapUnavailable,
    StaleMap,
    AccessUnavailable,
    Allowed(Accounts),
}

async fn check(pool: &Pool, id: Uuid, versions: &map::Versions, hashes: &[String], extend: bool, limit: Duration) -> Check {
    let deadline = time::Instant::now() + limit;
    match time::timeout_at(deadline, versions.current(pool, id)).await {
        Ok(Ok(true)) => {}
        Ok(Ok(false)) => return Check::StaleMap,
        _ => return Check::MapUnavailable,
    }
    match time::timeout_at(deadline, database::accounts(pool, id, hashes, extend)).await {
        Ok(Ok(accounts)) => Check::Allowed(accounts),
        _ => Check::AccessUnavailable,
    }
}

enum Work {
    Open(Opening, oneshot::Sender<Result<String, Refusal>>),
    Verify(Option<(String, oneshot::Sender<bool>)>),
}

fn begin(room: &mut Room, command: Command) -> Result<Option<Work>, line::End> {
    match command {
        Command::Enter(opening, reply) => {
            if reply.is_closed() {
                return Ok(None);
            }
            if opening.frame["type"] == "return"
                && let Err(reason) = room.verify_ticket(&opening, now_ms())
            {
                let _ = reply.send(Err(reason));
                return Ok(None);
            }
            return Ok(Some(Work::Open(opening, reply)));
        }
        Command::Check(user, reply) => return Ok(Some(Work::Verify(Some((user, reply))))),
        Command::Kick(user, reply) => {
            let _ = reply.send(room.kick(&user));
        }
        Command::Count(reply) => {
            let _ = reply.send(room.seats.values().filter(|seat| seat.line.is_some()).count());
        }
        Command::People(reply) => {
            let _ = reply.send(room.world.standing());
        }
        Command::Map(hash, reply) => {
            let authorized = room.seats.values().any(|s| s.hash == hash && !s.line.as_ref().is_some_and(line::Line::consented));
            let _ = reply.send(authorized.then(|| room.map.json.clone()));
        }
        Command::Close(end, reply) => {
            let _ = reply.send(());
            return Err(end);
        }
    }
    Ok(None)
}

fn simulate(room: &mut Room, now: u64, next_status_ms: &mut u64) {
    if now >= *next_status_ms {
        *next_status_ms = now.saturating_add(STATUS_INTERVAL_MS);
        if let Ok(elapsed) = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH) {
            room.world.expire_status(elapsed.as_millis() as u64);
        }
    }
    room.tick(now);
}

async fn run(
    room: &mut Room,
    pool: Pool,
    mut stop: watch::Receiver<bool>,
    mut commands: mpsc::Receiver<Command>,
    mut events: mpsc::Receiver<Input>,
) -> line::End {
    let mut tick = time::interval(Duration::from_millis(TICK_INTERVAL_MS));
    tick.set_missed_tick_behavior(MissedTickBehavior::Skip);
    let mut last_busy_ms = now_ms();
    let mut next_check_ms = last_busy_ms + ACCESS_INTERVAL_MS;
    let mut next_status_ms = last_busy_ms + STATUS_INTERVAL_MS;
    loop {
        if *stop.borrow() {
            return line::RESTART;
        }
        let work = tokio::select! {
            _ = stop.changed() => return line::RESTART,
            _ = tick.tick() => {
                let now = now_ms();
                simulate(room, now, &mut next_status_ms);
                if room.seats.is_empty() {
                    if now.saturating_sub(last_busy_ms) >= IDLE_MS && commands.is_empty() {
                        return line::RESTART;
                    }
                    continue;
                }
                last_busy_ms = now;
                if now < next_check_ms {
                    continue;
                }
                Work::Verify(None)
            }
            Some(input) = events.recv() => {
                room.input(input, now_ms());
                continue;
            }
            command = commands.recv() => {
                let Some(command) = command else { return line::RESTART };
                match begin(room, command) {
                    Ok(Some(work)) => work,
                    Ok(None) => continue,
                    Err(end) => return end,
                }
            }
        };
        let (hashes, extend, limit) = match &work {
            Work::Open(o, _) => {
                let returning = o.frame["type"] == "return";
                (vec![o.hash.clone()], returning, if returning { RETURN_TIMEOUT } else { QUERY_TIMEOUT })
            }
            Work::Verify(person) => {
                let hashes = room.seats.values().filter(|s| person.as_ref().is_none_or(|(u, _)| u == &s.user)).map(|s| s.hash.clone()).collect();
                (hashes, person.is_some(), QUERY_TIMEOUT)
            }
        };
        let asked_ms = now_ms();
        let versions = room.map.versions.clone();
        let checking = check(&pool, room.office, &versions, &hashes, extend, limit);
        tokio::pin!(checking);
        let answer = loop {
            tokio::select! {
                _ = stop.changed() => return line::RESTART,
                _ = tick.tick() => simulate(room, now_ms(), &mut next_status_ms),
                Some(input) = events.recv() => room.input(input, now_ms()),
                answer = &mut checking => break answer,
            }
        };
        let mut accounts = match answer {
            Check::Allowed(accounts) => accounts,
            Check::StaleMap => {
                log("error", "office.map.refresh.failed", json!({"officeId":room.office.to_string()}));
                return line::RESTART;
            }
            Check::MapUnavailable | Check::AccessUnavailable => {
                let name = match work {
                    Work::Open(o, reply) => {
                        let returning = o.frame["type"] == "return";
                        if returning && matches!(answer, Check::AccessUnavailable) {
                            if !reply.is_closed() {
                                let _ = reply.send(room.return_unchecked(o, now_ms()));
                            }
                            next_check_ms = now_ms();
                        } else {
                            let _ = reply.send(Err(Refusal::unavailable()));
                        }
                        if returning { "office.client.reconnect.access.failed" } else { "office.admission.failed" }
                    }
                    Work::Verify(person) => {
                        if let Some((_, reply)) = person {
                            let _ = reply.send(false);
                        }
                        next_check_ms = asked_ms + RETRY_MS;
                        "office.access.check.failed"
                    }
                };
                log("error", name, json!({"officeId":room.office.to_string()}));
                continue;
            }
        };
        match work {
            Work::Open(opening, reply) => {
                if !reply.is_closed() {
                    let account = accounts.remove(&opening.hash);
                    let _ = reply.send(room.enter(opening, account, asked_ms, now_ms()));
                }
            }
            Work::Verify(person) => {
                room.recheck(person.as_ref().map(|(s, _)| s.as_str()), &accounts, asked_ms);
                if let Some((_, reply)) = person {
                    let _ = reply.send(true);
                } else {
                    next_check_ms = asked_ms + ACCESS_INTERVAL_MS;
                }
            }
        }
    }
}
