//! The office task owns both the session table and simulation. Checks are ordered within
//! an office. While PostgreSQL is busy the same task still accepts input and ticks.
mod access;
mod social;
use access::{Failure, Verified};
mod voice;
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
use social::Social;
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
    SpotlightGrant { hash: String, reply: oneshot::Sender<Option<(String, String, String)>> },
    MediaGrant { hash: String, require_admin: bool, reply: oneshot::Sender<social::GrantResult> },
    Audiences(oneshot::Sender<std::collections::BTreeMap<String, Vec<String>>>),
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
            result = map::load(&settings, office, 0) => result,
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
        let mut voice = voice::Jobs::new(settings.media.clone());
        let end = run(&mut room, pool, stop.clone(), commands, events, &mut voice, &settings).await;
        if !*stop.borrow() {
            voice.close(&mut room);
        }
        tokio::join!(dispose(room, end, writer), voice.drain());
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

enum Work {
    Social(Social),
    Open(Opening, oneshot::Sender<Result<String, Refusal>>),
    Verify(Option<(String, oneshot::Sender<bool>)>),
}

fn begin(room: &mut Room, command: Command) -> Result<Option<Work>, line::End> {
    match command {
        Command::SpotlightGrant { hash, reply } => {
            let answer = room
                .seats
                .iter()
                .find(|(_, s)| s.hash == hash && s.line.as_ref().is_some_and(|l| !l.gone() && !l.consented()))
                .and_then(|(id, _)| room.world.spotlight_listener(id));
            let _ = reply.send(answer);
        }
        Command::MediaGrant { hash, require_admin, reply } => return Ok(Some(Work::Social(Social::Grant { hash, require_admin, reply }))),
        Command::Audiences(reply) => {
            let _ = reply.send(room.world.audiences());
        }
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
            let count = room.kick(&user);
            room.world.private_reconcile(now_ms());
            room.world.refresh_voice(now_ms());
            room.broadcast();
            let _ = reply.send(count);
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
    voice: &mut voice::Jobs,
    settings: &Arc<Settings>,
) -> line::End {
    let mut tick = time::interval(Duration::from_millis(TICK_INTERVAL_MS));
    tick.set_missed_tick_behavior(MissedTickBehavior::Skip);
    let mut pending = social::Queue::default();
    let mut queued = std::collections::VecDeque::new();
    let mut last_busy_ms = now_ms();
    let mut next_check_ms = last_busy_ms + ACCESS_INTERVAL_MS;
    let mut next_status_ms = last_busy_ms + STATUS_INTERVAL_MS;
    loop {
        if *stop.borrow() {
            return line::RESTART;
        }
        voice.pump(room);
        pending.expire(room, now_ms());
        let work = tokio::select! {
            _=std::future::ready(()), if !pending.is_empty()=>Work::Social(pending.batch()),
            result=voice.next(),if voice.active()=>{voice.apply(room,result);continue;}
            _ = stop.changed() => return line::RESTART,
            _ = tick.tick() => {
                let now = now_ms();
                simulate(room, now, &mut next_status_ms);
                if room.seats.is_empty() {
                    if now.saturating_sub(last_busy_ms) >= IDLE_MS && commands.is_empty() && queued.is_empty() {
                        return line::RESTART;
                    }
                    continue;
                }
                last_busy_ms = now;
                if room.world.meet_needs_check(){ Work::Social(Social::Meet) }
                else if now < next_check_ms {
                    continue;
                }
                else {Work::Verify(None)}
            }
            Some(input) = events.recv() => {
                pending.receive(room,input,now_ms());
                continue;
            }
            command = async {match queued.pop_front(){Some(c)=>Some(c),None=>commands.recv().await}} => {
                let Some(command) = command else { return line::RESTART };
                match begin(room, command) {
                    Ok(Some(work)) => work,
                    Ok(None) => continue,
                    Err(end) => return end,
                }
            }
        };
        let (hashes, extend, limit) = match &work {
            Work::Social(_) => (room.seats.values().map(|s| s.hash.clone()).collect(), false, QUERY_TIMEOUT),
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
        let read = access::Read {
            office: room.office,
            versions: room.map.versions.clone(),
            sequence: room.map.sequence,
            desks: room.world.has_desks(),
            hashes,
            extend,
            limit,
        };
        // One cancellable storage task per office. Dropping the room aborts
        // the pending query and no row decoding runs on a simulation turn.
        let mut checking = JoinSet::new();
        let db = pool.clone();
        let config = settings.clone();
        checking.spawn(async move { read.check(&db, &config).await });
        let mut invalidated = false;
        let answer = loop {
            tokio::select! {
                _ = stop.changed() => return line::RESTART,
                _ = tick.tick() => {
                    let now=now_ms();
                    simulate(room, now, &mut next_status_ms);
                    pending.expire(room,now);
                    voice.pump(room);
                },
                result=voice.next(),if voice.active()=>voice.apply(room,result),
                Some(input) = events.recv() => pending.receive(room,input,now_ms()),
                Some(command)=commands.recv(),if queued.len()<CONTROL_QUEUE=>{
                    match command{
                        Command::Check(..)=>{invalidated=true;queued.push_back(command);}
                        Command::Kick(..)|Command::Close(..)|Command::Audiences(..)|Command::Count(..)=>{
                            invalidated|=matches!(command,Command::Kick(..));
                            if let Err(end)=begin(room,command){return end;}
                            voice.pump(room);
                        }
                        _=>queued.push_back(command),
                    }
                }
                answer = checking.join_next() => break answer.and_then(Result::ok).unwrap_or(Err(Failure::MapUnavailable)),
            }
        };
        // A concurrent revocation invalidates even a successfully completed query.
        let answer = if invalidated { Err(Failure::MapUnavailable) } else { answer };
        let Verified { mut accounts, owners, map } = match answer {
            Ok(verified) => verified,
            Err(Failure::StaleMap) => {
                log("error", "office.map.refresh.failed", json!({"officeId":room.office.to_string()}));
                return line::RESTART;
            }
            Err(Failure::MapUnavailable | Failure::AccessUnavailable) => {
                let name = match work {
                    Work::Social(work) => {
                        work.finish(room, false, None);
                        "office.access.check.failed"
                    }
                    Work::Open(o, reply) => {
                        let returning = o.frame["type"] == "return";
                        if returning && matches!(answer, Err(Failure::AccessUnavailable)) {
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
        if let Some(map) = map {
            access::replace_map(room, map);
        }
        match work {
            Work::Social(work) => {
                room.recheck(None, &accounts, asked_ms);
                work.finish(room, true, owners.as_ref());
            }
            Work::Open(opening, reply) => {
                if let Some(owners) = owners {
                    room.world.private_owners(&owners, now_ms());
                    room.world.refresh_voice(now_ms());
                    room.broadcast();
                }
                if !reply.is_closed() {
                    let account = accounts.remove(&opening.hash);
                    let _ = reply.send(room.enter(opening, account, asked_ms, now_ms()));
                }
            }
            Work::Verify(person) => {
                room.recheck(person.as_ref().map(|(s, _)| s.as_str()), &accounts, asked_ms);
                if let Some(owners) = owners {
                    room.world.private_owners(&owners, now_ms());
                } else {
                    room.world.private_reconcile(now_ms());
                }
                room.world.refresh_voice(now_ms());
                room.broadcast();
                if let Some((_, reply)) = person {
                    let _ = reply.send(true);
                } else {
                    next_check_ms = asked_ms + ACCESS_INTERVAL_MS;
                }
            }
        }
    }
}
