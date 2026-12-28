//! The office task owns both the session table and simulation. Checks are ordered within
//! an office. While PostgreSQL is busy the same task still accepts input and ticks.
mod access;
mod actions;
mod assignment;
mod chat;
pub(crate) mod desks;
pub(crate) mod refresh;
mod signals;
mod social;
mod spotlight;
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
    ZoneRead(oneshot::Sender<(map::PublicMap, Arc<office_server::world::FinishedMap>)>),
    Zone(Box<map::PreparedZone>, oneshot::Sender<bool>),
    Refresh(oneshot::Sender<bool>),
    Fence(Option<String>, oneshot::Sender<bool>),
    Bookings(String, oneshot::Sender<()>),
    Features(Bytes, oneshot::Sender<()>),
    SpotlightGrant { hash: String, publish: bool, track: bool, reply: oneshot::Sender<Option<(String, String, String)>> },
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
            // Node applies the latest projection once during onCreate.
            result = map::load(&settings, office, 1) => result,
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
        let mut room = Room {
            last_tick: None,
            office,
            id,
            epoch_ms,
            seats: Default::default(),
            editor: None,
            world: World::for_office(geometry, office.to_string(), epoch_ms),
            map,
            activity,
            capacity: settings.capacity,
        };
        let fields = json!({"roomId":room.id,"officeId":office.to_string(),"capacity":room.capacity});
        log("info", "office.room.created", fields);
        office_server::counters::MAP_APPLIES.add(1);
        log(
            "info",
            "office.map.applied",
            json!({"officeId":office.to_string(),"roomId":room.id,"worldGeometryChanged":false,
           "navigationChanged":false,"seatsChanged":false,"changedPropCount":0,"worldVersion":room.world.world_version(),"playerCount":0,"relocatedPlayers":0}),
        );
        let mut voice = voice::Jobs::new(settings.media.clone());
        settings.fences.state().open(office, &room.id, room.map.versions.desks());
        let end = run(&mut room, pool, stop.clone(), commands, events, &mut voice, &settings).await;
        settings.fences.state().close(office, &room.id);
        if !*stop.borrow() {
            voice.close(&mut room);
        }
        let fields = json!({"officeId":office.to_string(),"roomId":room.id,"remainingClients":0});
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
    Refresh(Vec<oneshot::Sender<bool>>),
    Social(Social),
    Open(Opening, oneshot::Sender<Result<String, Refusal>>),
    Verify(Option<(String, oneshot::Sender<bool>)>),
}

fn begin(
    room: &mut Room,
    command: Command,
    refresh: &mut refresh::Refresh,
    assignment: &mut assignment::Assignment,
    settings: &Settings,
) -> Result<Option<Work>, line::End> {
    match command {
        Command::ZoneRead(reply) => {
            let _ = reply.send((room.map.clone(), room.world.map.clone()));
        }
        Command::Zone(prepared, reply) => {
            let _ = reply.send(prepared.apply(room));
        }
        Command::Refresh(reply) => refresh.request(reply),
        Command::Fence(operation, reply) => assignment.sync(room, &settings.fences, Some((operation, reply))),
        Command::Bookings(user, reply) => {
            if let Some(frame) = map::event("booking-notices", json!({})) {
                for line in room.seats.values().filter(|s| s.user == user).filter_map(|s| s.line.as_ref()).filter(|l| !l.gone() && !l.consented()) {
                    line.bytes(frame.clone());
                }
            }
            let _ = reply.send(());
        }
        Command::Features(bytes, reply) => {
            for line in room.seats.values().filter_map(|s| s.line.as_ref()) {
                line.bytes(bytes.clone());
            }
            let _ = reply.send(());
        }
        Command::SpotlightGrant { hash, publish, track, reply } => {
            let answer = room
                .seats
                .iter()
                .find(|(_, s)| s.hash == hash && s.line.as_ref().is_none_or(|l| !l.consented()))
                .and_then(|(id, _)| room.world.spotlight_token_context(id, publish, track));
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
    let mut actions = actions::Actions::new(&pool, room.office);
    let mut refresh = refresh::Refresh::default();
    let mut assignment = assignment::Assignment::default();
    assignment.sync(room, &settings.fences, None);
    let mut queued = std::collections::VecDeque::new();
    let mut last_busy_ms = now_ms();
    let mut next_check_ms = last_busy_ms + ACCESS_INTERVAL_MS;
    let mut next_status_ms = last_busy_ms + STATUS_INTERVAL_MS;
    loop {
        if *stop.borrow() {
            return line::RESTART;
        }
        actions.signals.finish_load(room);
        voice.pump(room);
        actions.pump(room);
        assignment.poll(room);
        let ready = queued.iter().position(|cmd| !actions.waiting(room, cmd));
        let work = tokio::select! {
            _=std::future::ready(()),if refresh.ready(now_ms())=>Work::Refresh(refresh.start()),
            result=actions.next()=>{actions.apply(room,result);continue;}
            _=std::future::ready(()), if !actions.pending.is_empty()=>Work::Social(actions.pending.batch()),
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
            Some(input) = events.recv() => { actions.receive(room,input); continue; }
            command = async {match ready {Some(i)=>queued.remove(i),None=>commands.recv().await}}, if ready.is_some() || queued.len()<CONTROL_QUEUE => {
                let Some(command) = command else { return line::RESTART };
                if actions.waiting(room, &command) { queued.push_back(command); continue; }
                actions.invalidate(room,&command);
                match begin(room, command,&mut refresh,&mut assignment,settings) {
                    Ok(Some(work)) => work,
                    Ok(None) => continue,
                    Err(end) => return end,
                }
            }
        };
        let (hashes, extend, limit) = match &work {
            Work::Refresh(_) => (Vec::new(), false, QUERY_TIMEOUT),
            Work::Social(_) => (room.seats.values().map(|s| s.hash.clone()).collect(), false, QUERY_TIMEOUT),
            Work::Open(o, _) => {
                actions.signals.begin_load(actions::Actions::opening_user(room, o).map(str::to_owned));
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
            previous: room.map.clone(),
            refresh: matches!(work, Work::Refresh(_)),
            verify: matches!(work, Work::Verify(_)),
            occupants: if matches!(work, Work::Social(_) | Work::Verify(None)) { vec![] } else { room.seats.values().map(|s| s.hash.clone()).collect() },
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
        let (snapshot, mut plans) = oneshot::channel();
        checking.spawn(async move { read.check(&db, &config, snapshot).await });
        let mut replans = refresh::Replans::default();
        let mut asked_snapshot = false;
        let mut invalidated = false;
        let answer = loop {
            actions.pump(room);
            tokio::select! {
                request = &mut plans, if !asked_snapshot => {
                    asked_snapshot = true;
                    if let Ok(reply)=request {let _=reply.send(room.world.map_occupants());}
                }
                _ = stop.changed() => return line::RESTART,
                _ = tick.tick() => {
                    let now=now_ms();
                    simulate(room, now, &mut next_status_ms);
                    assignment.poll(room);
                    voice.pump(room);
                },
                result=voice.next(),if voice.active()=>{voice.apply(room,result);assignment.poll(room);voice.pump(room);},
                result=actions.next()=>actions.apply(room,result),
                Some(input) = events.recv() => actions.receive(room,input),
                Some(command)=commands.recv(),if queued.len()<CONTROL_QUEUE=>{
                    actions.invalidate(room,&command);
                    match command{
                        Command::Check(..)=>{invalidated=true;queued.push_back(command);}
                        Command::Kick(..)|Command::Close(..)|Command::Audiences(..)|Command::Count(..)|Command::Refresh(..)|Command::Fence(..)|Command::Bookings(..)|Command::Features(..)|Command::Map(..)|Command::People(..)=>{
                            invalidated|=matches!(command,Command::Kick(..));
                            if let Err(end)=begin(room,command,&mut refresh,&mut assignment,settings){return end;}
                            voice.pump(room);
                        }
                        _=>queued.push_back(command),
                    }
                }
                answer = checking.join_next() => {
                    let mut verified = match answer.and_then(Result::ok).unwrap_or(Err(Failure::MapUnavailable)) {
                        Ok(verified) => verified,
                        Err(err) => break Err(err),
                    };
                    if !invalidated && let Some(update) = &mut verified.map {
                        room.recheck(None, &verified.accounts, asked_ms);
                        if replans.retry(room, update) {
                            let snapshot = room.world.map_occupants();
                            checking.spawn_blocking(move || {
                                if let Some(mut update) = verified.map.take() {
                                    update.prepared = update.prepared.plan(snapshot);
                                    verified.map = Some(update);
                                }
                                Ok(verified)
                            });
                            continue;
                        }
                    }
                    break Ok(verified);
                }
            }
        };
        // A concurrent revocation invalidates even a successfully completed query.
        let answer = if invalidated {
            Err(Failure::MapUnavailable)
        } else {
            answer.and_then(|mut verified| {
                if verified.retry_map {
                    refresh.failed(now_ms());
                }
                if let Some(update) = verified.map.take() {
                    if !replans.apply(room, update, &mut actions.desks, &mut assignment, &settings.fences) {
                        return Err(Failure::MapUnavailable);
                    }
                    refresh.applied();
                }
                Ok(verified)
            })
        };
        let Verified { mut accounts, owners, .. } = match answer {
            Ok(verified) => verified,
            Err(Failure::MapUnavailable | Failure::AccessUnavailable) => {
                if (!invalidated && matches!(answer, Err(Failure::MapUnavailable))) || matches!(work, Work::Refresh(_)) {
                    refresh.failed(now_ms());
                }
                let mut fields = json!({"officeId":room.office.to_string()});
                let name = match work {
                    Work::Refresh(replies) => {
                        for reply in replies {
                            let _ = reply.send(false);
                        }
                        "office.map.refresh.failed"
                    }
                    Work::Social(work) => {
                        work.finish(room, false, None);
                        "office.access.check.failed"
                    }
                    Work::Open(o, reply) => {
                        let returning = o.frame["type"] == "return";
                        if returning {
                            fields["sessionId"] = o.frame["sessionId"].clone();
                        }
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
                log("error", name, fields);
                continue;
            }
        };
        match work {
            Work::Refresh(replies) => {
                for reply in replies {
                    let _ = reply.send(true);
                }
            }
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
