//! Profile and availability storage never run on the actor turn. Completions belong to one live line.
use super::{Input, Pool, Room, Uuid, now_ms};
use crate::{
    config::QUERY_TIMEOUT,
    database::{self, Accounts, StoreResult},
    log,
};
use office_server::{
    protocol::valid_event,
    world::{Availability, preset_character},
};
use serde_json::{Value, json};
use std::collections::BTreeMap;
use tokio::{
    task::{AbortHandle, JoinError, JoinSet},
    time::timeout,
};
const MAX_COMMANDS_COUNT: usize = 128;
const SQL_TIMEOUT_MS: u64 = 4_000;
const STATUS_UPDATE_MIN_INTERVAL_MS: u64 = 500;
const STATUS_MAX_DURATION_MS: u64 = 30 * 24 * 60 * 60 * 1000;
const SAVE_FAILED: &str = "Could not save your availability. Try again.";
const INVALID: &str = "Invalid availability or custom status.";
const BUSY: &str = "Availability update is busy. Try again shortly.";
#[derive(Clone)]
enum Kind {
    Character(String),
    Nickname,
    Availability(Availability),
}
#[derive(Clone)]
struct Request {
    id: String,
    line: Uuid,
    hash: String,
    user: String,
    token: u64,
    asked_ms: u64,
    request_id: Option<String>,
    kind: Kind,
}
struct Pending {
    request: Request,
    abort: AbortHandle,
}
pub(super) struct Commands {
    pool: Pool,
    office: Uuid,
    jobs: JoinSet<Completion>,
    pending: BTreeMap<(String, u8), Pending>,
    loading: Option<String>,
    after_load: Option<Request>,
    last_status: BTreeMap<String, u64>,
    token: u64,
}
pub(super) struct Completion {
    request: Request,
    accounts: Option<Accounts>,
    answer: Result<Answer, ()>,
}
enum Answer {
    Character(bool),
    Nickname(Option<String>),
    Availability(Availability),
}
fn kind_key(kind: &Kind) -> u8 {
    match kind {
        Kind::Character(_) => 0,
        Kind::Nickname => 1,
        Kind::Availability(_) => 2,
    }
}
fn tell(room: &Room, id: &str, event: &str, payload: Value) {
    if let Some(line) = room.seats.get(id).and_then(|s| s.line.as_ref()).filter(|l| !l.gone() && !l.consented()) {
        line.send(&json!({"type":"event","event":event,"payload":payload}));
    }
}
fn error(room: &Room, id: &str, message: &str, request: Option<&str>) {
    let mut payload = json!({"error":message});
    if let Some(request) = request {
        payload["requestId"] = request.into();
    }
    tell(room, id, "user-status-error", payload);
}
impl Request {
    fn current(&self, room: &Room) -> bool {
        room.seats
            .get(&self.id)
            .is_some_and(|s| s.hash == self.hash && s.user == self.user && s.line.as_ref().is_some_and(|l| l.id == self.line && !l.gone() && !l.consented()))
    }
}
impl Commands {
    pub fn new(pool: Pool, office: Uuid) -> Self {
        Self { pool, office, jobs: JoinSet::new(), pending: Default::default(), loading: None, after_load: None, last_status: Default::default(), token: 0 }
    }
    pub fn status_pending_for(&self, user: &str) -> bool {
        self.after_load.as_ref().is_some_and(|request| request.user == user)
            || self.pending.values().any(|p| matches!(p.request.kind, Kind::Availability(_)) && p.request.user == user)
    }
    pub fn active(&self) -> bool {
        !self.jobs.is_empty()
    }
    pub async fn next(&mut self) -> Option<Result<Completion, JoinError>> {
        self.jobs.join_next().await
    }
    pub fn pump(&mut self, room: &mut Room) {
        self.last_status.retain(|id, _| room.seats.contains_key(id));
        self.pending.retain(|_, pending| {
            let current = pending.request.current(room);
            if matches!(pending.request.kind, Kind::Availability(_)) {
                return true;
            }
            if !current {
                pending.abort.abort();
            }
            current
        });
    }
    pub fn recheck(&mut self, room: &mut Room, user: &str) {
        if self.after_load.as_ref().is_some_and(|request| request.user == user)
            && let Some(request) = self.after_load.take().filter(|r| r.current(room))
        {
            error(room, &request.id, SAVE_FAILED, request.request_id.as_deref());
        }
        self.pending.retain(|_, pending| {
            if pending.request.user != user {
                return true;
            }
            if matches!(pending.request.kind, Kind::Availability(_)) {
                if pending.request.current(room) {
                    error(room, &pending.request.id, SAVE_FAILED, pending.request.request_id.as_deref());
                }
                pending.request.line = Uuid::nil();
                return true;
            }
            pending.abort.abort();
            false
        });
    }
    pub fn receive(&mut self, room: &mut Room, input: Input, now: u64) -> Option<Input> {
        let name = input.frame["event"].as_str().unwrap_or_default();
        if !matches!(name, "character" | "nickname" | "user-status") {
            return Some(input);
        }
        self.pump(room);
        let seat = room.seats.get(&input.session).filter(|s| s.line.as_ref().is_some_and(|l| l.id == input.line_id && !l.gone() && !l.consented()))?;
        let payload = &input.frame["payload"];
        let request_id = payload["requestId"]
            .as_str()
            .filter(|id| id.len() <= 64 && !id.is_empty() && id.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'_' || c == b'-'))
            .map(str::to_owned);
        let unix = room.epoch_ms.saturating_add(now);
        if !valid_event(name, payload, true)
            || (name == "user-status"
                && payload["customStatus"]["expiresAtMs"].as_f64().map(|v| v as u64).is_some_and(|end| end <= unix || end - unix > STATUS_MAX_DURATION_MS))
        {
            if name == "user-status" {
                error(room, &input.session, INVALID, request_id.as_deref());
            }
            return None;
        }
        let kind = match name {
            "character" => {
                let character = payload.as_str()?;
                if !preset_character(character) && !custom_id(character) {
                    return None;
                }
                Kind::Character(character.into())
            }
            "nickname" => Kind::Nickname,
            _ => {
                if self.status_pending_for(&seat.user)
                    || self.last_status.get(&input.session).is_some_and(|at| now.saturating_sub(*at) < STATUS_UPDATE_MIN_INTERVAL_MS)
                {
                    error(room, &input.session, BUSY, request_id.as_deref());
                    return None;
                }
                self.last_status.insert(input.session.clone(), now);
                let mut profile = room.world.current_availability(&input.session)?;
                profile.update(payload, unix);
                Kind::Availability(profile)
            }
        };
        let key = (input.session.clone(), kind_key(&kind));
        if let Some(old) = self.pending.remove(&key) {
            old.abort.abort();
        }
        if self.jobs.len() >= MAX_COMMANDS_COUNT {
            if name == "user-status" {
                error(room, &input.session, BUSY, request_id.as_deref());
            }
            return None;
        }
        self.token = self.token.wrapping_add(1);
        let request = Request {
            id: input.session,
            line: input.line_id,
            hash: seat.hash.clone(),
            user: seat.user.clone(),
            token: self.token,
            asked_ms: now,
            request_id,
            kind,
        };
        if matches!(request.kind, Kind::Availability(_)) && self.loading.as_ref() == Some(&request.user) {
            self.after_load = Some(request);
        } else {
            self.start(request);
        }
        None
    }
    pub fn begin_load(&mut self, user: Option<String>) {
        self.loading = user;
    }
    pub fn finish_load(&mut self, room: &Room) {
        self.loading = None;
        // Do not carry an old line's command into a replacement session.
        if let Some(mut request) = self.after_load.take().filter(|r| r.current(room)) {
            if self.jobs.len() >= MAX_COMMANDS_COUNT {
                error(room, &request.id, BUSY, request.request_id.as_deref());
                return;
            }
            if let Kind::Availability(profile) = &mut request.kind {
                profile.expire(room.epoch_ms.saturating_add(now_ms()));
            }
            self.start(request);
        }
    }
    fn start(&mut self, request: Request) {
        let key = (request.id.clone(), kind_key(&request.kind));
        let pool = self.pool.clone();
        let office = self.office;
        let work = request.clone();
        let abort = self.jobs.spawn(async move { execute(pool, office, work).await });
        self.pending.insert(key, Pending { request, abort });
    }
    pub fn apply(&mut self, room: &mut Room, result: Option<Result<Completion, JoinError>>) {
        let Some(Ok(done)) = result else { return };
        let key = (done.request.id.clone(), kind_key(&done.request.kind));
        if self.pending.get(&key).is_none_or(|p| p.request.token != done.request.token) {
            return;
        }
        let allowed = self.pending.remove(&key).is_some_and(|pending| pending.request.current(room));
        if !allowed || !done.request.current(room) {
            return;
        }
        if let Some(accounts) = &done.accounts {
            room.recheck(Some(&done.request.user), accounts, done.request.asked_ms);
        }
        if !done.request.current(room) {
            return;
        }
        match done.answer {
            Ok(Answer::Character(true)) => {
                if let Kind::Character(character) = &done.request.kind {
                    room.world.apply_character(&done.request.id, character);
                }
            }
            Ok(Answer::Nickname(nickname)) => room.world.apply_nickname(&done.request.id, nickname.as_deref()),
            Ok(Answer::Availability(profile)) => {
                room.world.apply_availability(&done.request.id, profile, done.request.request_id, room.epoch_ms.saturating_add(now_ms()))
            }
            Err(()) => match done.request.kind {
                Kind::Availability(_) => error(room, &done.request.id, SAVE_FAILED, done.request.request_id.as_deref()),
                Kind::Nickname => log(
                    "error",
                    "office.nickname.refresh.failed",
                    json!({"officeId":room.office.to_string(),"username":done.request.user,"sessionId":done.request.id}),
                ),
                _ => {}
            },
            _ => {}
        }
        room.broadcast();
    }
}
fn custom_id(id: &str) -> bool {
    id.len() == 43
        && id.get(..7).is_some_and(|prefix| prefix.eq_ignore_ascii_case("custom-"))
        && id
            .get(7..)
            .and_then(|value| Uuid::try_parse(value).ok())
            .is_some_and(|uuid| uuid.get_version_num() == 4 && uuid.get_variant() == uuid::Variant::RFC4122)
}
async fn execute(pool: Pool, office: Uuid, request: Request) -> Completion {
    let result = timeout(QUERY_TIMEOUT, async {
        let accounts = database::accounts(&pool, office, std::slice::from_ref(&request.hash), false).await?;
        if accounts.get(&request.hash).is_none_or(|a| a.username != request.user || a.role.is_none()) {
            return Ok::<_, Box<dyn std::error::Error + Send + Sync>>((Err(()), accounts));
        }
        let answer = perform(&pool, office, &request).await?;
        // Re-read access after slow storage before publishing to a live line.
        let accounts = database::accounts(&pool, office, std::slice::from_ref(&request.hash), false).await?;
        let authorized = accounts.get(&request.hash).is_some_and(|a| a.username == request.user && a.role.is_some());
        Ok((if authorized { Ok(answer) } else { Err(()) }, accounts))
    })
    .await;
    match result {
        Ok(Ok((answer, accounts))) => Completion { request, accounts: Some(accounts), answer },
        _ => Completion { request, accounts: None, answer: Err(()) },
    }
}
async fn perform(pool: &Pool, office: Uuid, request: &Request) -> StoreResult<Answer> {
    let mut db = pool.get().await?;
    Ok(match &request.kind {
        Kind::Character(id) => Answer::Character(if preset_character(id) {
            true
        } else if let Some(uuid) = id.get(7..).and_then(|v| Uuid::try_parse(v).ok()) {
            db.query_opt("SELECT 1 FROM app_user_character_models WHERE id=$1 AND username=$2", &[&uuid, &request.user]).await?.is_some()
        } else {
            false
        }),
        Kind::Nickname => Answer::Nickname(
            db.query_opt("SELECT nickname FROM app_users WHERE username=$1", &[&request.user])
                .await?
                .map(|row| row.try_get::<_, Option<String>>(0))
                .transpose()?
                .flatten(),
        ),
        Kind::Availability(profile) => {
            let status = &profile.status;
            let custom = profile.custom.as_ref();
            let text = custom.map(|c| c.text.as_str()).unwrap_or_default();
            let emoji = custom.map(|c| c.emoji.as_str()).unwrap_or_default();
            let expires = custom.and_then(|c| c.expires_at_ms).map(|n| n as f64);
            let transaction = db.transaction().await?;
            transaction.query_one("SELECT set_config('statement_timeout',$1,true)", &[&format!("{SQL_TIMEOUT_MS}ms")]).await?;
            transaction
                .execute(
                    "INSERT INTO app_office_user_availability(office_id,username,status,custom_status_text,custom_status_emoji,custom_status_expires_at)
                 VALUES($1,$2,$3,$4,$5,to_timestamp($6::double precision/1000.0))
                 ON CONFLICT(office_id,username) DO UPDATE SET
                   status=EXCLUDED.status,custom_status_text=EXCLUDED.custom_status_text,
                   custom_status_emoji=EXCLUDED.custom_status_emoji,custom_status_expires_at=EXCLUDED.custom_status_expires_at,updated_at=now()
                 WHERE (app_office_user_availability.status,app_office_user_availability.custom_status_text,
                        app_office_user_availability.custom_status_emoji,app_office_user_availability.custom_status_expires_at)
                 IS DISTINCT FROM (EXCLUDED.status,EXCLUDED.custom_status_text,EXCLUDED.custom_status_emoji,EXCLUDED.custom_status_expires_at)",
                    &[&office, &request.user, &status, &text, &emoji, &expires],
                )
                .await?;
            transaction.commit().await?;
            Answer::Availability(profile.clone())
        }
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{
        line,
        room_tests::{account, join, room},
    };
    use deadpool_postgres::{Manager, Runtime};
    use tokio_postgres::{Config, NoTls};
    fn commands(office: Uuid) -> Commands {
        Commands::new(Pool::builder(Manager::new(Config::new(), NoTls)).max_size(1).runtime(Runtime::Tokio1).build().unwrap(), office)
    }
    fn request(room: &Room, id: &str, kind: Kind) -> Request {
        let seat = &room.seats[id];
        Request {
            id: id.into(),
            line: seat.line.as_ref().unwrap().id,
            hash: seat.hash.clone(),
            user: seat.user.clone(),
            token: 1,
            asked_ms: 10,
            request_id: Some("press".into()),
            kind,
        }
    }
    fn install(commands: &mut Commands, request: Request) {
        let abort = commands.jobs.spawn(std::future::pending());
        commands.pending.insert((request.id.clone(), kind_key(&request.kind)), Pending { request, abort });
    }
    fn completion(request: Request, role: Option<&str>, answer: Result<Answer, ()>) -> Completion {
        let mut accounts = Accounts::new();
        accounts.insert(request.hash.clone(), account(&request.user, role));
        Completion { request, accounts: Some(accounts), answer }
    }
    fn frames(rx: &mut line::Receiver) -> Vec<Value> {
        std::iter::from_fn(|| rx.packets.try_recv().ok()).filter_map(|p| office_server::protocol::decode_server(&p.bytes)).collect()
    }
    #[tokio::test]
    async fn an_open_read_orders_the_next_save_and_cannot_publish_it_on_a_replacement() {
        for takeover in [false, true] {
            let (mut room, _records) = room();
            let (id, mut rx, _, line) = join(&mut room, "alice");
            frames(&mut rx);
            let mut commands = commands(room.office);
            commands.begin_load(Some("alice".to_owned()));
            let press = || Input { session: id.clone(), line_id: line, frame: json!({"event":"user-status","payload":{"status":"lunch","requestId":"press"}}) };
            commands.receive(&mut room, press(), 10);
            commands.receive(&mut room, press(), 600);
            assert!(commands.status_pending_for("alice"));
            assert!(!commands.status_pending_for("bob"));
            assert!(!commands.active());
            assert!(frames(&mut rx).iter().any(|f| f["payload"]["error"] == BUSY));
            let (current, _replacement) = if takeover {
                let (new, rx, _, _) = join(&mut room, "alice");
                (new, Some(rx))
            } else {
                (id.clone(), None)
            };
            commands.finish_load(&room);
            assert_eq!(commands.active(), !takeover);
            if !takeover {
                let request = commands.pending.values().next().unwrap().request.clone();
                let Kind::Availability(profile) = request.kind.clone() else { panic!() };
                commands.apply(&mut room, Some(Ok(completion(request, Some("user"), Ok(Answer::Availability(profile))))));
            }
            assert!(!commands.status_pending_for("alice"));
            assert_eq!(room.world.current_availability(&current).unwrap().status, if takeover { "available" } else { "lunch" });
        }
    }
    #[tokio::test]
    async fn custom_status_deadlines_encoded_as_whole_floats_are_still_bounded() {
        let (mut room, _records) = room();
        let (id, mut rx, _, line) = join(&mut room, "alice");
        frames(&mut rx);
        let mut commands = commands(room.office);
        for at in [1000.0, 1e13] {
            let frame = json!({"event":"user-status","payload":{"status":"lunch","customStatus":{"text":"Lunch","emoji":"","expiresAtMs":at}}});
            commands.receive(&mut room, Input { session: id.clone(), line_id: line, frame }, 10);
        }
        assert!(!commands.active());
        assert_eq!(frames(&mut rx).iter().filter(|f| f["payload"]["error"] == INVALID).count(), 2);
    }
    #[tokio::test]
    async fn removed_member_cannot_publish_after_a_slow_profile_read() {
        for kind in [Kind::Nickname, Kind::Character("character-male-b".into()), Kind::Availability(Availability { status: "toilet".into(), custom: None })] {
            let (mut room, _records) = room();
            let (id, mut rx, _, _) = join(&mut room, "alice");
            frames(&mut rx);
            let mut commands = commands(room.office);
            let req = request(&room, &id, kind);
            install(&mut commands, req.clone());
            let answer = match req.kind {
                Kind::Nickname => Answer::Nickname(Some("forbidden".into())),
                Kind::Character(_) => Answer::Character(true),
                Kind::Availability(_) => Answer::Availability(Availability { status: "toilet".into(), custom: None }),
            };
            commands.apply(&mut room, Some(Ok(completion(req, None, Ok(answer)))));
            assert!(!room.seats.contains_key(&id));
            assert!(!frames(&mut rx).iter().any(|f| f["event"] == "user-status"));
        }
    }
    #[tokio::test]
    async fn stale_results_cannot_cross_return_takeover_or_recheck_and_save_survives_drop() {
        for mode in ["return", "takeover", "recheck", "drop"] {
            let (mut room, _records) = room();
            let (id, mut rx, _, _) = join(&mut room, "alice");
            frames(&mut rx);
            let mut commands = commands(room.office);
            let req = request(&room, &id, Kind::Availability(Availability { status: "toilet".into(), custom: None }));
            install(&mut commands, req.clone());
            match mode {
                "return" => {
                    let (line, _rx) = line::Line::pair();
                    room.seats.get_mut(&id).unwrap().line = Some(line);
                }
                "takeover" => {
                    let (_new, _rx, _, _) = join(&mut room, "alice");
                }
                "recheck" => commands.recheck(&mut room, "alice"),
                _ => room.seats.get_mut(&id).unwrap().disconnect(11),
            }
            commands.pump(&mut room);
            assert!(commands.status_pending_for("alice"), "{mode}");
            commands
                .apply(&mut room, Some(Ok(completion(req, Some("user"), Ok(Answer::Availability(Availability { status: "toilet".into(), custom: None }))))));
            assert!(!commands.status_pending_for("alice"));
            assert!(!frames(&mut rx).iter().any(|f| f["event"] == "user-status"), "{mode}");
        }
    }
    #[tokio::test]
    async fn storage_timeout_has_terminal_reference_reply_and_releases_pending_slot() {
        let (mut room, _records) = room();
        let (id, mut rx, _, _) = join(&mut room, "alice");
        frames(&mut rx);
        let mut commands = commands(room.office);
        let req = request(&room, &id, Kind::Availability(Availability { status: "toilet".into(), custom: None }));
        install(&mut commands, req.clone());
        commands.apply(&mut room, Some(Ok(Completion { request: req, accounts: None, answer: Err(()) })));
        assert!(!commands.status_pending_for("alice"));
        assert!(room.seats.contains_key(&id));
        assert!(
            frames(&mut rx).iter().any(|f| f["event"] == "user-status-error" && f["payload"]["error"] == SAVE_FAILED && f["payload"]["requestId"] == "press")
        );
    }
    #[test]
    fn custom_character_ids_require_the_reference_uuid_version_and_variant() {
        assert!(custom_id("custom-00000000-0000-4000-8000-000000000001"));
        for value in [
            "custom-00000000-0000-1000-8000-000000000001",
            "custom-00000000-0000-4000-0000-000000000001",
            "custom-00000000000040008000000000000001",
            "custom-1",
            "forged",
        ] {
            assert!(!custom_id(value));
        }
    }
}
