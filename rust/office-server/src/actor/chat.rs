//! Bounded chat storage jobs. Only the actor reads live channels and delivers content.
use super::{Input, Pool, Room, Uuid};
use crate::{
    config::QUERY_TIMEOUT,
    database::{self, Accounts, StoreResult},
};
use office_server::{
    protocol::valid_event,
    world::chat::{RateLimiter, normalize},
};
use serde_json::{Value, json};
use std::collections::{BTreeMap, BTreeSet};
use tokio::{
    task::{AbortHandle, JoinError, JoinSet},
    time::timeout,
};

const MAX_PENDING_COUNT: usize = 256;
const CHAT_FAILED: &str = "Chat could not be sent.";
const SQL_TIMEOUT_MS: u64 = 4_000;
#[derive(Clone)]
struct Identity {
    session: String,
    line: Uuid,
    hash: String,
    user: String,
}
impl Identity {
    fn current(&self, room: &Room) -> bool {
        room.seats
            .get(&self.session)
            .is_some_and(|s| s.user == self.user && s.hash == self.hash && s.line.as_ref().is_some_and(|l| l.id == self.line && !l.gone() && !l.consented()))
    }
}
#[derive(Clone)]
struct Request {
    token: u64,
    sender: Identity,
    people: Vec<Identity>,
    payload: Value,
}
struct Pending {
    request: Request,
    abort: AbortHandle,
}
pub(super) struct Completion {
    request: Request,
    accounts: Option<Accounts>,
    message: Result<Value, &'static str>,
    asked_ms: u64,
}
pub(super) struct Commands {
    pool: Pool,
    office: Uuid,
    jobs: JoinSet<Completion>,
    pending: BTreeMap<u64, Pending>,
    rate: RateLimiter,
    token: u64,
}
fn tell(room: &Room, identity: &Identity, name: &str, payload: Value) {
    if identity.current(room)
        && let Some(line) = room.seats.get(&identity.session).and_then(|s| s.line.as_ref())
    {
        line.send(&json!({"type":"event","event":name,"payload":payload}));
    }
}
fn refusal(room: &Room, req: &Request, reason: &str) {
    let mut payload = json!({"error":CHAT_FAILED,"reason":reason});
    if req.payload["scope"].is_string() && req.payload["text"].is_string() {
        payload["scope"] = req.payload["scope"].clone();
        payload["text"] = req.payload["text"].clone();
        if req.payload["targetUsername"].is_string() {
            payload["targetUsername"] = req.payload["targetUsername"].clone();
        }
    }
    tell(room, &req.sender, "chat-error", payload);
}
impl Commands {
    pub fn new(pool: Pool, office: Uuid) -> Self {
        Self { pool, office, jobs: JoinSet::new(), pending: BTreeMap::new(), rate: RateLimiter::default(), token: 0 }
    }
    pub fn active(&self) -> bool {
        !self.jobs.is_empty()
    }
    pub async fn next(&mut self) -> Option<Result<Completion, JoinError>> {
        self.jobs.join_next().await
    }
    pub fn pump(&mut self, room: &mut Room) {
        self.pending.retain(|_, p| {
            let current = p.request.sender.current(room);
            if !current {
                p.abort.abort();
            }
            current
        });
    }
    pub fn recheck(&mut self, room: &mut Room, user: &str) {
        self.pending.retain(|_, p| {
            let stale = p.request.sender.user == user || (p.request.payload["scope"] == "dm" && p.request.payload["targetUsername"].as_str() == Some(user));
            if stale {
                p.abort.abort();
                refusal(room, &p.request, "failed");
            }
            !stale
        });
    }
    pub fn receive(&mut self, room: &mut Room, input: Input, now: u64) -> Option<Input> {
        if input.frame["event"] != "chat" {
            return Some(input);
        }
        self.pump(room);
        let seat = room.seats.get(&input.session)?;
        let sender = Identity { session: input.session, line: input.line_id, hash: seat.hash.clone(), user: seat.user.clone() };
        if !sender.current(room) {
            return None;
        }
        self.token = self.token.wrapping_add(1);
        let people = room
            .seats
            .iter()
            .filter_map(|(id, s)| {
                s.line.as_ref().filter(|l| !l.gone() && !l.consented()).map(|l| Identity {
                    session: id.clone(),
                    line: l.id,
                    hash: s.hash.clone(),
                    user: s.user.clone(),
                })
            })
            .collect();
        let request = Request { token: self.token, sender, people, payload: input.frame["payload"].clone() };
        if !valid_event("chat", &request.payload, true) {
            refusal(room, &request, "failed");
            return None;
        }
        if !self.rate.accept(&request.sender.user, now) {
            refusal(room, &request, "tooFast");
            return None;
        }
        if self.pending.len() >= MAX_PENDING_COUNT {
            refusal(room, &request, "failed");
            return None;
        }
        let pool = self.pool.clone();
        let office = self.office;
        let work = request.clone();
        let abort = self.jobs.spawn(async move { execute(pool, office, work, now).await });
        self.pending.insert(request.token, Pending { request, abort });
        None
    }
    pub fn apply(&mut self, room: &mut Room, result: Option<Result<Completion, JoinError>>) {
        let Some(Ok(done)) = result else { return };
        if self.pending.remove(&done.request.token).is_none() || !done.request.sender.current(room) {
            return;
        }
        let Some(accounts) = done.accounts else {
            refusal(room, &done.request, "failed");
            return;
        };
        // A join that completed during storage has its own admission check. It was
        // absent from this read and must survive reconciliation of its older peers.
        let captured: BTreeSet<_> = done.request.people.iter().map(|i| (i.session.as_str(), i.hash.as_str())).collect();
        room.recheck_matching(&accounts, done.asked_ms, |id, seat| captured.contains(&(id, seat.hash.as_str())));
        if !done.request.sender.current(room) {
            return;
        }
        match done.message {
            Err(reason) => refusal(room, &done.request, reason),
            Ok(mut message) => {
                let scope = done.request.payload["scope"].as_str().unwrap_or_default();
                let recipients = room.world.chat_recipients(scope, &done.request.sender.session, done.request.payload["targetUsername"].as_str());
                message["sessionId"] = done.request.sender.session.clone().into();
                for id in recipients {
                    let Some(seat) = room.seats.get(&id) else { continue };
                    let Some(line) = seat.line.as_ref() else { continue };
                    if captured.contains(&(id.as_str(), seat.hash.as_str()))
                        && !accounts.get(&seat.hash).is_some_and(|a| a.username == seat.user && a.role.is_some())
                    {
                        continue;
                    }
                    let identity = Identity { session: id, line: line.id, hash: seat.hash.clone(), user: seat.user.clone() };
                    tell(room, &identity, "chat-message", message.clone());
                }
            }
        }
        room.world.private_reconcile(crate::now_ms());
        room.world.refresh_voice(crate::now_ms());
        room.broadcast();
    }
}
// OfficeChat checks ordinary membership even for a platform maintainer.
async fn member(db: &tokio_postgres::Client, office: Uuid, user: &str) -> StoreResult<bool> {
    let row = db
        .query_opt(
            "SELECT 1 FROM app_offices o
         LEFT JOIN app_office_memberships m ON m.office_id=o.id AND m.username=$2
         WHERE o.id=$1 AND o.archived_at IS NULL AND (o.owner_username=$2 OR m.role IN ('admin','user'))",
            &[&office, &user],
        )
        .await?;
    Ok(row.is_some())
}

async fn denied(db: &tokio_postgres::Client, office: Uuid, sender: &str, recipient: Option<&str>) -> StoreResult<Option<&'static str>> {
    if !member(db, office, sender).await? {
        return Ok(Some("failed"));
    }
    if let Some(target) = recipient
        && !member(db, office, target).await?
    {
        return Ok(Some("readerGone"));
    }
    Ok(None)
}

async fn prepare(pool: &Pool, office: Uuid, request: &Request, scope: &str, recipient: Option<&str>) -> StoreResult<Result<Value, &'static str>> {
    let mut db = pool.get().await?;
    if let Some(reason) = denied(&db, office, &request.sender.user, recipient).await? {
        return Ok(Err(reason));
    }
    let text = normalize(request.payload["text"].as_str().ok_or("missing chat text")?);
    let mut message = json!({"officeId":office.to_string(),"scope":scope,"senderUsername":request.sender.user,"text":text});
    if let Some(target) = recipient {
        message["recipientUsername"] = json!(target);
    }
    if scope == "nearby" {
        message["id"] = Uuid::new_v4().to_string().into();
        message["createdAt"] = crate::metrics::iso(time::OffsetDateTime::now_utc()).into();
    } else {
        // Bound the wait for a concurrent Node transaction holding the table or sequence.
        let tx = db.transaction().await?;
        tx.query_one("SELECT set_config('statement_timeout',$1,true)", &[&format!("{SQL_TIMEOUT_MS}ms")]).await?;
        let row = tx
            .query_one(
                r#"INSERT INTO app_office_chat_messages(office_id,scope,sender_username,recipient_username,body)
               VALUES($1,$2,$3,$4,$5)
               RETURNING id::text,to_char(created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')"#,
                &[&office, &scope, &request.sender.user, &recipient, &text],
            )
            .await?;
        message["id"] = row.try_get::<_, String>(0)?.into();
        message["createdAt"] = row.try_get::<_, String>(1)?.into();
        tx.commit().await?;
    }
    Ok(Ok(message))
}

async fn execute(pool: Pool, office: Uuid, request: Request, asked_ms: u64) -> Completion {
    let work = async {
        let scope = request.payload["scope"].as_str().ok_or("missing chat scope")?;
        let recipient = if scope == "dm" { Some(request.payload["targetUsername"].as_str().ok_or("missing recipient")?) } else { None };
        let message = prepare(&pool, office, &request, scope, recipient).await?;
        // Confirm both sides after slow persistence, using the original session hashes.
        let mut hashes: Vec<_> = request.people.iter().map(|i| i.hash.clone()).collect();
        if !hashes.contains(&request.sender.hash) {
            hashes.push(request.sender.hash.clone());
        }
        let accounts = database::accounts(&pool, office, &hashes, false).await?;
        let db = pool.get().await?;
        let reason = denied(&db, office, &request.sender.user, recipient).await?;
        Ok::<_, Box<dyn std::error::Error + Send + Sync>>((reason.map_or(message, Err), accounts))
    };
    let (message, accounts) = match timeout(QUERY_TIMEOUT, work).await {
        Ok(Ok((message, accounts))) => (message, Some(accounts)),
        _ => (Err("failed"), None),
    };
    Completion { request, message, accounts, asked_ms }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{
        line,
        room_tests::{account, join, room},
    };
    fn commands(office: Uuid) -> Commands {
        let manager = deadpool_postgres::Manager::new(tokio_postgres::Config::new(), tokio_postgres::NoTls);
        Commands::new(Pool::builder(manager).max_size(1).build().unwrap(), office)
    }
    fn events(rx: &mut line::Receiver) -> Vec<Value> {
        std::iter::from_fn(|| rx.packets.try_recv().ok())
            .filter_map(|p| office_server::protocol::decode_server(&p.bytes))
            .filter(|f| f["event"] == "chat-message" || f["event"] == "chat-error")
            .collect()
    }
    fn send(commands: &mut Commands, room: &mut Room, id: &str, line: Uuid, scope: &str, at: u64) -> Request {
        commands.receive(
            room,
            Input {
                session: id.into(),
                line_id: line,
                frame: json!({"event":"chat","payload":{"scope":scope,"text":"  secret\r\nwords ","targetUsername":"bob"}}),
            },
            at,
        );
        commands.pending.values().next_back().unwrap().request.clone()
    }
    fn complete(request: Request, room: &Room, role: Option<&str>) -> Completion {
        let accounts = request.people.iter().map(|i| (i.hash.clone(), account(&i.user, if i.user == "alice" { role } else { Some("user") }))).collect();
        Completion {
            message: Ok(
                json!({"id":"4","officeId":room.office.to_string(),"scope":request.payload["scope"],"senderUsername":"alice","recipientUsername":"bob","text":"secret\nwords","createdAt":"2026-12-28T00:00:00.000Z"}),
            ),
            request,
            accounts: Some(accounts),
            asked_ms: 10,
        }
    }
    #[tokio::test]
    async fn private_delivery_and_sender_echo_exclude_bystanders() {
        let (mut room, _records) = room();
        room.capacity = 3;
        let (a, mut arx, _, line) = join(&mut room, "alice");
        let (_, mut brx, _, _) = join(&mut room, "bob");
        let (_, mut crx, _, _) = join(&mut room, "other");
        let mut commands = commands(room.office);
        let request = send(&mut commands, &mut room, &a, line, "dm", 10);
        let completion = complete(request, &room, Some("user"));
        commands.apply(&mut room, Some(Ok(completion)));
        assert_eq!(events(&mut arx).len(), 1);
        assert_eq!(events(&mut brx).len(), 1);
        assert!(events(&mut crx).is_empty());
        assert!(commands.pending.is_empty());
    }
    #[tokio::test]
    async fn delivery_uses_live_receivers_and_rejects_removed_dropped_or_revoked_senders() {
        for stale in ["removed", "replaced", "dropped", "returned", "sender-removed", "sender-role"] {
            let (mut room, _records) = room();
            let (a, mut arx, _, line) = join(&mut room, "alice");
            let (b, mut brx, _, _) = join(&mut room, "bob");
            let mut commands = commands(room.office);
            let request = send(&mut commands, &mut room, &a, line, "dm", 10);
            let completion = complete(request, &room, if stale == "sender-role" { None } else { Some("user") });
            let mut new_rx = None;
            match stale {
                "removed" => {
                    room.kick("bob");
                }
                "sender-removed" => {
                    room.kick("alice");
                }
                "replaced" | "returned" => {
                    let (new, rx) = line::Line::pair();
                    room.seats.get_mut(&b).unwrap().line = Some(new);
                    new_rx = Some(rx);
                }
                "dropped" => {
                    room.seats.get_mut(&b).unwrap().disconnect(11);
                }
                _ => {}
            }
            commands.apply(&mut room, Some(Ok(completion)));
            assert!(events(&mut brx).is_empty(), "{stale}");
            if let Some(rx) = &mut new_rx {
                assert_eq!(events(rx).len(), 1, "a currently authorized replacement receives live chat: {stale}");
            }
            if stale.starts_with("sender") {
                assert!(events(&mut arx).is_empty(), "{stale}");
            }
        }
    }
    #[tokio::test]
    async fn storage_failure_and_rate_limit_answer_with_original_conversation() {
        let (mut room, _records) = room();
        let (a, mut rx, _, line) = join(&mut room, "alice");
        let mut commands = commands(room.office);
        let request = send(&mut commands, &mut room, &a, line, "dm", 10);
        let mut completion = complete(request, &room, Some("user"));
        completion.accounts = None;
        completion.message = Err("failed");
        commands.apply(&mut room, Some(Ok(completion)));
        commands.receive(
            &mut room,
            Input { session: a.clone(), line_id: line, frame: json!({"event":"chat","payload":{"scope":"dm","text":"again","targetUsername":"bob"}}) },
            11,
        );
        let frames = events(&mut rx);
        assert_eq!(frames.len(), 2);
        assert_eq!(frames[0]["payload"]["reason"], "failed");
        assert_eq!(frames[0]["payload"]["text"], "  secret\r\nwords ");
        assert_eq!(frames[1]["payload"], json!({"error":CHAT_FAILED,"reason":"tooFast","scope":"dm","text":"again","targetUsername":"bob"}));
        assert!(room.seats.contains_key(&a));
    }
    #[tokio::test]
    async fn external_recheck_cancels_jobs_and_late_answers_cannot_deliver() {
        let (mut room, _records) = room();
        let (a, mut rx, _, line) = join(&mut room, "alice");
        let (_, mut brx, _, _) = join(&mut room, "bob");
        let mut commands = commands(room.office);
        let request = send(&mut commands, &mut room, &a, line, "dm", 10);
        let completion = complete(request, &room, Some("user"));
        commands.recheck(&mut room, "bob");
        commands.apply(&mut room, Some(Ok(completion)));
        assert!(commands.pending.is_empty());
        assert_eq!(events(&mut rx)[0]["payload"]["reason"], "failed");
        assert!(events(&mut brx).is_empty());
    }
    #[tokio::test]
    async fn sender_disconnect_aborts_pending_work_and_cleans_state() {
        let (mut room, _records) = room();
        let (a, _rx, _, line) = join(&mut room, "alice");
        let mut commands = commands(room.office);
        send(&mut commands, &mut room, &a, line, "office", 10);
        room.seats.get_mut(&a).unwrap().disconnect(11);
        commands.pump(&mut room);
        assert!(commands.pending.is_empty());
    }
    #[tokio::test]
    async fn pending_work_has_a_bound_and_overflow_answers_without_losing_old_work() {
        let (mut room, _records) = room();
        let (a, mut rx, _, line) = join(&mut room, "alice");
        let mut commands = commands(room.office);
        for n in 0..MAX_PENDING_COUNT {
            send(&mut commands, &mut room, &a, line, "office", n as u64 * 5_000);
        }
        commands.receive(
            &mut room,
            Input { session: a, line_id: line, frame: json!({"event":"chat","payload":{"scope":"office","text":"overflow"}}) },
            MAX_PENDING_COUNT as u64 * 5_000,
        );
        assert_eq!(commands.pending.len(), MAX_PENDING_COUNT);
        let frames = events(&mut rx);
        assert_eq!(frames.len(), 1);
        assert_eq!(frames[0]["payload"], json!({"error":CHAT_FAILED,"reason":"failed","scope":"office","text":"overflow"}));
    }
    #[tokio::test]
    async fn a_join_during_storage_is_not_removed_by_the_older_access_read() {
        let (mut room, _records) = room();
        let (a, _rx, _, line) = join(&mut room, "alice");
        let mut commands = commands(room.office);
        let request = send(&mut commands, &mut room, &a, line, "office", 10);
        let completion = complete(request, &room, Some("user"));
        let (bob, mut rx, _, _) = join(&mut room, "bob");
        commands.apply(&mut room, Some(Ok(completion)));
        assert!(room.seats.contains_key(&bob));
        assert_eq!(room.seats[&bob].checked_ms, 1, "an earlier read cannot renew an unrelated admission");
        assert_eq!(events(&mut rx).len(), 1);
    }
    #[tokio::test]
    async fn unrelated_member_recheck_does_not_cancel_a_valid_send() {
        let (mut room, _records) = room();
        let (a, mut rx, _, line) = join(&mut room, "alice");
        let (_, mut brx, _, _) = join(&mut room, "bob");
        let mut commands = commands(room.office);
        let request = send(&mut commands, &mut room, &a, line, "office", 10);
        let completion = complete(request, &room, Some("user"));
        commands.recheck(&mut room, "bob");
        commands.apply(&mut room, Some(Ok(completion)));
        assert_eq!(events(&mut rx).len(), 1);
        assert_eq!(events(&mut brx).len(), 1);
    }
}
