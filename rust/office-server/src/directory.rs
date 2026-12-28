//! This mailbox serializes only lookups, rate counters and creation. No room ever
//! holds another room's lock, and no database or socket wait occurs here.
use crate::{
    actor::{self, Handle},
    admission::{ACCOUNT_JOINS, ADDRESS_JOINS, Attempts, Refusal},
    config::Settings,
    log, now_ms,
};
use deadpool_postgres::Pool;
use std::{collections::HashMap, sync::Arc};
use tokio::{
    sync::{mpsc, oneshot, watch},
    task::{JoinHandle, JoinSet},
};
use uuid::Uuid;

const DIRECTORY_QUEUE: usize = 512;
#[derive(Clone)]
pub struct Directory(mpsc::Sender<Request>);
enum Request {
    Join(Uuid, String, oneshot::Sender<Result<Handle, Refusal>>),
    Address(String, oneshot::Sender<bool>),
    Return(String, oneshot::Sender<Option<Handle>>),
    Lookup(Option<Uuid>, oneshot::Sender<Vec<Handle>>),
}

impl Directory {
    pub fn start(settings: Arc<Settings>, pool: Option<Pool>, mut stop: watch::Receiver<bool>) -> (Self, JoinHandle<()>) {
        let (tx, mut rx) = mpsc::channel(DIRECTORY_QUEUE);
        let task = tokio::spawn(async move {
            // A retiring room can still be flushing records after its handle
            // has been removed or a replacement has opened for this office.
            let mut tasks = JoinSet::new();
            let mut rooms = HashMap::<Uuid, Handle>::new();
            let mut addresses = Attempts::default();
            let mut accounts = Attempts::default();
            loop {
                let command = tokio::select! {
                    _ = stop.changed() => break,
                    Some(result) = tasks.join_next(), if !tasks.is_empty() => {
                        report(result);
                        continue;
                    }
                    command = rx.recv() => command,
                };
                let Some(command) = command else { break };
                rooms.retain(|_, room| !room.controls.is_closed());
                match command {
                    Request::Join(office, user, reply) => {
                        if !accounts.take(user, now_ms(), ACCOUNT_JOINS) {
                            let _ = reply.send(Err(Refusal::too_many()));
                        } else if let Some(db) = pool.as_ref() {
                            let handle = rooms.entry(office).or_insert_with(|| actor::start(&mut tasks, office, settings.clone(), db.clone(), stop.clone()));
                            let _ = reply.send(Ok(handle.clone()));
                        } else {
                            let _ = reply.send(Err(Refusal::unavailable()));
                        }
                    }
                    Request::Address(address, reply) => {
                        let _ = reply.send(addresses.take(address, now_ms(), ADDRESS_JOINS));
                    }
                    Request::Return(id, reply) => {
                        let _ = reply.send(rooms.values().find(|h| h.id == id).cloned());
                    }
                    Request::Lookup(id, reply) => {
                        let _ = reply.send(rooms.values().filter(|h| id.is_none_or(|id| id == h.office)).cloned().collect());
                    }
                }
            }
            drop(rx);
            drop(rooms);
            while let Some(result) = tasks.join_next().await {
                report(result);
            }
        });
        (Self(tx), task)
    }

    pub async fn check_address(&self, address: String) -> Result<(), Refusal> {
        let (tx, rx) = oneshot::channel();
        self.0.try_send(Request::Address(address, tx)).map_err(|_| Refusal::unavailable())?;
        rx.await.map_err(|_| Refusal::unavailable())?.then_some(()).ok_or_else(Refusal::too_many)
    }
    pub async fn join(&self, id: Uuid, user: String) -> Result<Handle, Refusal> {
        let (tx, rx) = oneshot::channel();
        self.0.try_send(Request::Join(id, user, tx)).map_err(|_| Refusal::unavailable())?;
        rx.await.map_err(|_| Refusal::unavailable())?
    }
    pub async fn by_room(&self, id: &str) -> Result<Handle, Refusal> {
        let (tx, rx) = oneshot::channel();
        self.0.try_send(Request::Return(id.to_owned(), tx)).map_err(|_| Refusal::expired())?;
        rx.await.ok().flatten().ok_or_else(Refusal::expired)
    }
    pub async fn offices(&self, id: Option<Uuid>) -> Option<Vec<Handle>> {
        let (tx, rx) = oneshot::channel();
        self.0.try_send(Request::Lookup(id, tx)).ok()?;
        rx.await.ok()
    }
}

fn report(result: Result<(), tokio::task::JoinError>) {
    if result.is_err() {
        log("error", "office.room.failed", serde_json::json!({}));
    }
}
