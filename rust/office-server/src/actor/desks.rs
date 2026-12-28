//! Desk and editor storage reads run independently of the office's 50 ms turn.
//! Every completion carries the line and intent that issued it.
use super::{Input, Pool, Room, Uuid, now_ms};
use crate::{
    config::QUERY_TIMEOUT,
    database::{self, Accounts, StoreResult},
};
use office_server::protocol::encode_client;
use serde_json::{Value, json};
use std::collections::BTreeMap;
use tokio::{
    task::{AbortHandle, JoinError, JoinSet},
    time::timeout,
};

const MAX_READS_COUNT: usize = 256;
const SQL_TIMEOUT_MS: u64 = 4_000;
const BUSY: &str = "Desk lookup is busy. Try again shortly.";
const UNAVAILABLE: &str = "Desk travel is unavailable.";
const ROUTE_UNAVAILABLE: &str = "This desk route is unavailable. Try again.";
const MAP_CHANGED: &str = "The office desk map changed. Choose your desk again.";
const FEATURE_UNAVAILABLE: &str = "Could not verify platform feature settings.";
const FEATURE_DISABLED: &str = "Map editing is disabled platform-wide.";
const FORBIDDEN: &str = "Only the office owner, an admin, or a maintainer can edit the map.";
const NO_ACCESS: &str = "Office not found or access denied.";
const DESK_MISSING: &str = "This desk no longer exists.";
const CLAIM_REQUIRED: &str = "Claim this desk before returning to it.";

#[derive(Clone)]
struct Request {
    id: String,
    line: Uuid,
    hash: String,
    user: String,
    intent: u64,
    token: u64,
    request_id: Option<String>,
    kind: Kind,
}
#[derive(Clone, Copy, PartialEq)]
enum Kind {
    Desk,
    Editor,
}
struct Pending {
    request: Request,
    abort: AbortHandle,
}
pub(super) struct Commands {
    pool: Pool,
    office: Uuid,
    jobs: JoinSet<Completion>,
    desks: BTreeMap<String, Pending>,
    editors: BTreeMap<String, Pending>,
    token: u64,
}
pub(super) struct Completion {
    request: Request,
    accounts: Option<Accounts>,
    answer: Answer,
    asked_ms: u64,
}
enum Answer {
    Desk(Result<Destination, &'static str>),
    Editor(Result<bool, &'static str>),
}
struct Destination {
    zone: String,
    x: f64,
    z: f64,
}
fn tell(room: &Room, id: &str, event: &str, payload: Value) {
    if let Some(line) = room.seats.get(id).and_then(|s| s.line.as_ref()).filter(|l| !l.gone() && !l.consented()) {
        line.send(&json!({"type":"event","event":event,"payload":payload}));
    }
}
fn desk_reply(room: &Room, request: &Request, status: &str, message: Option<&str>) {
    let mut payload = json!({"status":status});
    if let Some(message) = message {
        payload["message"] = message.into();
    }
    if let Some(id) = &request.request_id {
        payload["requestId"] = id.clone().into();
    }
    tell(room, &request.id, "auto-move-status", payload);
}
fn editor_role(role: &str) -> bool {
    matches!(role, "owner" | "admin" | "maintainer")
}
fn publish(room: &mut Room) {
    let editor = room.editor.as_ref().map(|(id, _)| id.clone());
    room.world.set_editor(editor.as_deref());
    let name = room.editor.as_ref().map(|(_, name)| name);
    for seat in room.seats.values() {
        if let Some(line) = &seat.line {
            line.send(&json!({"type":"event","event":"map-edit-lock","payload":{"editorUsername":name}}));
        }
    }
}
pub(crate) fn release_invalid(room: &mut Room) {
    if room.editor.as_ref().is_some_and(|(id, _)| !room.seats.get(id).is_some_and(|s| editor_role(&s.role) && !s.line.as_ref().is_some_and(|l| l.consented())))
    {
        room.editor = None;
        publish(room);
    }
}
impl Commands {
    pub fn new(pool: Pool, office: Uuid) -> Self {
        Self { pool, office, jobs: JoinSet::new(), desks: BTreeMap::new(), editors: BTreeMap::new(), token: 0 }
    }
    pub fn active(&self) -> bool {
        !self.jobs.is_empty()
    }
    pub async fn next(&mut self) -> Option<Result<Completion, JoinError>> {
        self.jobs.join_next().await
    }
    pub fn pump(&mut self, room: &mut Room) {
        release_invalid(room);
        let stale: Vec<_> = self
            .desks
            .iter()
            .chain(self.editors.iter())
            .filter(|(_, p)| !p.request.current(room))
            .map(|(_, p)| (p.request.id.clone(), p.request.kind))
            .collect();
        for (id, kind) in stale {
            self.invalidate(room, &id, kind, None);
        }
    }
    fn invalidate(&mut self, room: &Room, id: &str, kind: Kind, answer: Option<(&str, Option<&str>)>) -> bool {
        let table = if kind == Kind::Desk { &mut self.desks } else { &mut self.editors };
        let Some(pending) = table.remove(id) else { return false };
        pending.abort.abort();
        if let Some((status, message)) = answer {
            desk_reply(room, &pending.request, status, message);
        }
        true
    }
    pub fn recheck(&mut self, room: &mut Room, username: &str) {
        let pending: Vec<_> =
            self.desks.values().chain(self.editors.values()).filter(|p| p.request.user == username).map(|p| (p.request.id.clone(), p.request.kind)).collect();
        for (id, kind) in pending {
            self.invalidate(room, &id, kind, (kind == Kind::Desk).then_some(("unreachable", Some(UNAVAILABLE))));
            if kind == Kind::Editor {
                tell(room, &id, "map-edit-lock-result", json!({"granted":false,"error":FEATURE_UNAVAILABLE}));
            }
        }
    }
    pub fn map_changed(&mut self, room: &mut Room) {
        let ids: Vec<_> = self.desks.keys().cloned().collect();
        for id in ids {
            self.invalidate(room, &id, Kind::Desk, Some(("cancelled", Some(MAP_CHANGED))));
        }
    }
    pub fn receive(&mut self, room: &mut Room, input: Input, now: u64) -> Option<Input> {
        self.pump(room);
        let name = input.frame["event"].as_str().unwrap_or_default();
        let seat = room.seats.get(&input.session).filter(|s| s.line.as_ref().is_some_and(|l| l.id == input.line_id && !l.gone() && !l.consented()))?;
        let payload = &input.frame["payload"];
        if !matches!(name, "return-to-desk" | "map-edit-lock") {
            let moves = (name == "input" && (payload["x"].as_f64().unwrap_or_default() != 0. || payload["z"].as_f64().unwrap_or_default() != 0.))
                || matches!(
                    name,
                    "auto-move"
                        | "auto-move-to-player"
                        | "auto-move-to-restroom"
                        | "auto-move-cancel"
                        | "follow-player"
                        | "sit"
                        | "vehicle"
                        | "ghost-mode"
                        | "vehicle-interact"
                        | "approach-conversation"
                );
            if moves {
                self.invalidate(room, &input.session, Kind::Desk, (name == "auto-move-cancel" || name == "input").then_some(("cancelled", None)));
            }
            return Some(input);
        }
        self.token = self.token.wrapping_add(1);
        let mut request = Request {
            id: input.session.clone(),
            line: input.line_id,
            hash: seat.hash.clone(),
            user: seat.user.clone(),
            intent: room.world.intent_revision(&input.session),
            token: self.token,
            request_id: payload["requestId"].as_str().map(str::to_owned),
            kind: if name == "return-to-desk" { Kind::Desk } else { Kind::Editor },
        };
        if encode_client(&json!({"type":"event","event":name,"payload":payload})).is_none() {
            if request.kind == Kind::Desk {
                request.request_id = None;
                desk_reply(room, &request, "unreachable", Some("Invalid desk destination."));
            }
            return None;
        }
        if request.kind == Kind::Editor && payload["active"] == false {
            self.invalidate(room, &request.id, Kind::Editor, None);
            if room.editor.as_ref().is_some_and(|(id, _)| *id == request.id) {
                room.editor = None;
                publish(room);
            }
            return None;
        }
        if request.kind == Kind::Desk {
            if !room.world.desk_admit(&request.id, payload, now) {
                desk_reply(room, &request, "unreachable", Some(BUSY));
                return None;
            }
            request.intent = room.world.intent_revision(&request.id);
            if self.invalidate(room, &request.id, Kind::Desk, None) {
                desk_reply(room, &request, "unreachable", Some(BUSY));
                return None;
            }
        } else {
            self.invalidate(room, &request.id, Kind::Editor, None);
        }
        if self.jobs.len() >= MAX_READS_COUNT {
            if request.kind == Kind::Desk {
                desk_reply(room, &request, "unreachable", Some(BUSY));
            } else {
                tell(room, &request.id, "map-edit-lock-result", json!({"granted":false,"error":FEATURE_UNAVAILABLE}));
            }
            return None;
        }
        let pool = self.pool.clone();
        let office = self.office;
        let desk = payload["deskId"].as_str().and_then(|id| Uuid::try_parse(id).ok());
        let work = request.clone();
        let abort = self.jobs.spawn(async move { execute(pool, office, work, desk, now).await });
        let table = if request.kind == Kind::Desk { &mut self.desks } else { &mut self.editors };
        table.insert(request.id.clone(), Pending { request, abort });
        None
    }
    pub fn apply(&mut self, room: &mut Room, result: Option<Result<Completion, JoinError>>) {
        let Some(Ok(done)) = result else { return };
        let table = if done.request.kind == Kind::Desk { &mut self.desks } else { &mut self.editors };
        if table.get(&done.request.id).is_none_or(|p| p.request.token != done.request.token) {
            return;
        }
        table.remove(&done.request.id);
        if !done.request.current(room) {
            return;
        }
        if let Some(accounts) = &done.accounts {
            room.recheck(Some(&done.request.user), accounts, done.asked_ms);
        }
        release_invalid(room);
        if !done.request.current(room) {
            return;
        }
        match done.answer {
            Answer::Desk(answer) => {
                let error = match answer {
                    Err(message) => Some(message),
                    Ok(destination) => {
                        (!room.world.begin_desk(&done.request.id, &destination.zone, destination.x, destination.z, done.request.request_id.clone(), now_ms()))
                            .then_some(ROUTE_UNAVAILABLE)
                    }
                };
                if let Some(message) = error {
                    desk_reply(room, &done.request, "unreachable", Some(message));
                }
            }
            Answer::Editor(answer) => {
                let role = room.seats.get(&done.request.id).map(|s| s.role.as_str()).unwrap_or_default();
                let payload = match answer {
                    Err(error) => json!({"granted":false,"error":error}),
                    Ok(false) => json!({"granted":false,"error":FEATURE_DISABLED}),
                    Ok(true) if !editor_role(role) => json!({"granted":false,"error":FORBIDDEN}),
                    Ok(true) if room.editor.as_ref().is_some_and(|(id, _)| *id != done.request.id) => {
                        json!({"granted":false,"editorUsername":room.editor.as_ref().map(|(_, name)| name)})
                    }
                    Ok(true) => {
                        room.editor = Some((done.request.id.clone(), done.request.user.clone()));
                        publish(room);
                        json!({"granted":true})
                    }
                };
                tell(room, &done.request.id, "map-edit-lock-result", payload);
            }
        }
        room.broadcast();
    }
}
impl Request {
    fn current(&self, room: &Room) -> bool {
        room.seats
            .get(&self.id)
            .is_some_and(|s| s.hash == self.hash && s.user == self.user && s.line.as_ref().is_some_and(|l| l.id == self.line && !l.gone() && !l.consented()))
            && (self.kind == Kind::Editor || room.world.intent_revision(&self.id) == self.intent)
    }
}
async fn execute(pool: Pool, office: Uuid, request: Request, desk: Option<Uuid>, asked_ms: u64) -> Completion {
    let fallback = || if request.kind == Kind::Desk { Answer::Desk(Err(UNAVAILABLE)) } else { Answer::Editor(Err(FEATURE_UNAVAILABLE)) };
    let result = timeout(QUERY_TIMEOUT, async {
        let answer = if request.kind == Kind::Desk {
            Answer::Desk(destination(&pool, office, &request.user, desk).await.unwrap_or(Err(UNAVAILABLE)))
        } else {
            Answer::Editor(editing_enabled(&pool).await.map_err(|_| FEATURE_UNAVAILABLE))
        };
        // Authorization comes after slow storage. The result cannot restore a role read before a revocation.
        let accounts = database::accounts(&pool, office, std::slice::from_ref(&request.hash), false).await?;
        Ok::<_, Box<dyn std::error::Error + Send + Sync>>((answer, accounts))
    })
    .await;
    let (answer, accounts) = match result {
        Ok(Ok((answer, accounts))) => (answer, Some(accounts)),
        _ => (fallback(), None),
    };
    Completion { request, answer, accounts, asked_ms }
}
async fn editing_enabled(pool: &Pool) -> StoreResult<bool> {
    let db = pool.get().await?;
    let row = db.query_opt("SELECT enabled FROM app_platform_feature_flags WHERE feature_key='map_editing'", &[]).await?;
    Ok(row.map(|r| r.try_get(0)).transpose()?.unwrap_or(true))
}
async fn destination(pool: &Pool, office: Uuid, user: &str, desk: Option<Uuid>) -> StoreResult<Result<Destination, &'static str>> {
    let mut db = pool.get().await?;
    let transaction = db.transaction().await?;
    // A client timeout drops this transaction, which queues ROLLBACK. Bound
    // the statement on PostgreSQL too so a blocked FOR SHARE cannot retain
    // its backend indefinitely while that rollback waits behind the query.
    transaction.query_one("SELECT set_config('statement_timeout',$1,true)", &[&format!("{SQL_TIMEOUT_MS}ms")]).await?;
    let map = transaction.query_opt("SELECT config::text,config_version FROM app_office_map_layouts WHERE office_id=$1 FOR SHARE", &[&office]).await?;
    let member = transaction.query_opt("SELECT 1 FROM app_offices offices LEFT JOIN app_office_memberships members ON members.office_id=offices.id AND members.username=$2 WHERE offices.id=$1 AND offices.archived_at IS NULL AND (offices.owner_username=$2 OR members.username IS NOT NULL)", &[&office, &user]).await?;
    if member.is_none() {
        return Ok(Err(NO_ACCESS));
    }
    let desks =
        transaction.query("SELECT id,zone_id,owner_username FROM app_office_desks WHERE office_id=$1 AND retired_at IS NULL ORDER BY id", &[&office]).await?;
    let row = desks.iter().find(|row| row.try_get::<_, Uuid>(0).ok() == desk);
    let Some((row, map)) = row.zip(map) else { return Ok(Err(DESK_MISSING)) };
    if row.try_get::<_, Option<String>>(2)?.as_deref() != Some(user) {
        return Ok(Err(CLAIM_REQUIRED));
    }
    let zone: String = row.try_get(1)?;
    let config: Value = serde_json::from_str(&map.try_get::<_, String>(0)?)?;
    let found = config["layout"]["zones"].as_array().and_then(|zones| zones.iter().find(|z| z["id"] == zone && z["kind"] == "private"));
    let Some((x, z)) = found.and_then(|v| Some((v["x"].as_f64()?, v["z"].as_f64()?))).filter(|(x, z)| x.is_finite() && z.is_finite()) else {
        return Ok(Err(DESK_MISSING));
    };
    transaction.commit().await?;
    Ok(Ok(Destination { zone, x, z }))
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
        let pool = Pool::builder(Manager::new(Config::new(), NoTls)).max_size(1).runtime(Runtime::Tokio1).build().unwrap();
        Commands::new(pool, office)
    }
    fn request(room: &Room, id: &str, kind: Kind) -> Request {
        let seat = &room.seats[id];
        Request {
            id: id.into(),
            line: seat.line.as_ref().unwrap().id,
            hash: seat.hash.clone(),
            user: seat.user.clone(),
            intent: room.world.intent_revision(id),
            token: 1,
            request_id: Some("press-1".into()),
            kind,
        }
    }
    fn install(commands: &mut Commands, request: Request) {
        let abort = commands.jobs.spawn(std::future::pending());
        let table = if request.kind == Kind::Desk { &mut commands.desks } else { &mut commands.editors };
        table.insert(request.id.clone(), Pending { request, abort });
    }
    fn complete(request: Request, role: Option<&str>, answer: Answer) -> Completion {
        let mut accounts = Accounts::new();
        accounts.insert(request.hash.clone(), account(&request.user, role));
        Completion { request, accounts: Some(accounts), answer, asked_ms: 10 }
    }
    fn events(rx: &mut crate::line::Receiver) -> Vec<Value> {
        std::iter::from_fn(|| rx.packets.try_recv().ok())
            .filter_map(|packet| office_server::protocol::decode_server(&packet.bytes))
            .filter(|frame| frame["type"] == "event")
            .collect()
    }
    #[tokio::test]
    async fn delayed_editor_read_uses_current_role_and_retains_drop_but_releases_demotion() {
        let (mut room, _records) = room();
        let (id, mut rx, _, _) = join(&mut room, "alice");
        events(&mut rx);
        let mut commands = commands(room.office);
        let req = request(&room, &id, Kind::Editor);
        install(&mut commands, req.clone());
        commands.apply(&mut room, Some(Ok(complete(req, Some("user"), Answer::Editor(Ok(true))))));
        assert!(room.editor.is_none());
        assert!(events(&mut rx).iter().any(|f| f["payload"]["error"] == FORBIDDEN));
        let req = request(&room, &id, Kind::Editor);
        install(&mut commands, req.clone());
        commands.apply(&mut room, Some(Ok(complete(req, Some("admin"), Answer::Editor(Ok(true))))));
        assert_eq!(room.editor.as_ref().map(|(owner, _)| owner.as_str()), Some(id.as_str()));
        let mut accounts = Accounts::new();
        accounts.insert("alice".into(), account("alice", Some("user")));
        room.recheck(None, &accounts, 20);
        release_invalid(&mut room);
        assert!(room.editor.is_none());
        room.seats.get_mut(&id).unwrap().role = "owner".into();
        room.editor = Some((id.clone(), "alice".into()));
        room.seats.get_mut(&id).unwrap().disconnect(21);
        release_invalid(&mut room);
        assert!(room.editor.is_some());
        room.kick("alice");
        release_invalid(&mut room);
        assert!(room.editor.is_none());
    }
    #[tokio::test]
    async fn slow_storage_failure_answers_without_removing_the_person() {
        let (mut room, _records) = room();
        let (id, mut rx, _, _) = join(&mut room, "alice");
        events(&mut rx);
        let mut commands = commands(room.office);
        for kind in [Kind::Desk, Kind::Editor] {
            let req = request(&room, &id, kind);
            install(&mut commands, req.clone());
            let answer = if kind == Kind::Desk { Answer::Desk(Err(UNAVAILABLE)) } else { Answer::Editor(Err(FEATURE_UNAVAILABLE)) };
            commands.apply(&mut room, Some(Ok(Completion { request: req, accounts: None, answer, asked_ms: 10 })));
        }
        assert!(room.seats.contains_key(&id));
        assert_eq!(*rx.close.borrow(), None);
        let sent = events(&mut rx);
        assert!(sent.iter().any(|f| f["payload"]["message"] == UNAVAILABLE));
        assert!(sent.iter().any(|f| f["payload"]["error"] == FEATURE_UNAVAILABLE));
    }
    #[tokio::test]
    async fn stale_lookup_cannot_cross_stop_new_map_new_line_or_removal() {
        for invalidation in ["stop", "manual", "ghost", "vehicle", "map", "line", "remove", "intent"] {
            let (mut room, _records) = room();
            let (id, mut rx, _, line) = join(&mut room, "alice");
            events(&mut rx);
            let mut commands = commands(room.office);
            let req = request(&room, &id, Kind::Desk);
            install(&mut commands, req.clone());
            match invalidation {
                "stop" => {
                    commands.receive(&mut room, Input { session: id.clone(), line_id: line, frame: json!({"event":"auto-move-cancel","payload":null}) }, 2);
                }
                "manual" | "ghost" | "vehicle" => {
                    let (name, payload) = match invalidation {
                        "manual" => ("input", json!({"x":1,"z":0})),
                        "ghost" => ("ghost-mode", json!({"enabled":false})),
                        _ => ("vehicle", json!("")),
                    };
                    commands.receive(&mut room, Input { session: id.clone(), line_id: line, frame: json!({"event":name,"payload":payload}) }, 2);
                }
                "map" => commands.map_changed(&mut room),
                "line" => {
                    let (line, _rx) = line::Line::pair();
                    room.seats.get_mut(&id).unwrap().line = Some(line);
                }
                "remove" => {
                    room.kick("alice");
                }
                _ => {
                    room.world.event(&id, "auto-move", &json!({"x":0,"z":0}), 2);
                }
            }
            commands.apply(&mut room, Some(Ok(complete(req, Some("admin"), Answer::Desk(Err(CLAIM_REQUIRED))))));
            let sent = events(&mut rx);
            assert!(!sent.iter().any(|f| f["payload"]["message"] == CLAIM_REQUIRED), "{invalidation}");
            if matches!(invalidation, "stop" | "manual" | "map") {
                assert_eq!(sent.iter().filter(|f| f["payload"]["status"] == "cancelled").count(), 1, "{invalidation}");
            }
        }
    }
    #[tokio::test]
    async fn disabled_feature_and_other_editor_have_reference_replies() {
        let (mut room, _records) = room();
        let (id, mut rx, _, _) = join(&mut room, "alice");
        let (bob, _bob_rx, _, _) = join(&mut room, "bob");
        events(&mut rx);
        let mut commands = commands(room.office);
        let req = request(&room, &id, Kind::Editor);
        install(&mut commands, req.clone());
        commands.apply(&mut room, Some(Ok(complete(req, Some("admin"), Answer::Editor(Ok(false))))));
        assert!(events(&mut rx).iter().any(|f| f["payload"]["error"] == FEATURE_DISABLED));
        room.seats.get_mut(&bob).unwrap().role = "admin".into();
        room.editor = Some((bob, "bob".into()));
        let req = request(&room, &id, Kind::Editor);
        install(&mut commands, req.clone());
        commands.apply(&mut room, Some(Ok(complete(req, Some("admin"), Answer::Editor(Ok(true))))));
        assert!(events(&mut rx).iter().any(|f| f["payload"] == json!({"granted":false,"editorUsername":"bob"})));
    }
    #[tokio::test]
    async fn an_external_membership_check_invalidates_pending_commands_with_terminal_feedback() {
        let (mut room, _records) = room();
        let (id, mut rx, _, _) = join(&mut room, "alice");
        events(&mut rx);
        let mut commands = commands(room.office);
        let desk = request(&room, &id, Kind::Desk);
        let editor = request(&room, &id, Kind::Editor);
        install(&mut commands, desk.clone());
        install(&mut commands, editor.clone());
        commands.recheck(&mut room, "alice");
        commands.apply(&mut room, Some(Ok(complete(editor, Some("admin"), Answer::Editor(Ok(true))))));
        commands.apply(&mut room, Some(Ok(complete(desk, Some("admin"), Answer::Desk(Err(CLAIM_REQUIRED))))));
        assert!(room.editor.is_none());
        let sent = events(&mut rx);
        assert_eq!(sent.iter().filter(|f| f["event"] == "auto-move-status").count(), 1);
        assert_eq!(sent.iter().filter(|f| f["event"] == "map-edit-lock-result").count(), 1);
        assert!(sent.iter().any(|f| f["payload"]["message"] == UNAVAILABLE));
        assert!(!sent.iter().any(|f| f["payload"]["message"] == CLAIM_REQUIRED));
    }
    #[tokio::test]
    async fn duplicate_lookup_is_busy_and_stale_completion_cannot_erase_newer_press() {
        let (mut room, _records) = room();
        let (id, mut rx, _, line) = join(&mut room, "alice");
        events(&mut rx);
        let mut commands = commands(room.office);
        let press = |request: &str| Input {
            session: id.clone(),
            line_id: line,
            frame: json!({"event":"return-to-desk","payload":{"deskId":"00000000-0000-4000-8000-000000000002","requestId":request}}),
        };
        commands.receive(&mut room, press("old"), 2);
        let old = commands.desks[&id].request.clone();
        commands.receive(&mut room, press("duplicate"), 2);
        assert!(commands.desks.is_empty());
        assert!(events(&mut rx).iter().any(|f| f["payload"] == json!({"status":"unreachable","message":BUSY,"requestId":"duplicate"})));
        commands.receive(&mut room, press("new"), 2);
        let newest = commands.desks[&id].request.token;
        commands.apply(&mut room, Some(Ok(complete(old, Some("user"), Answer::Desk(Err(CLAIM_REQUIRED))))));
        assert_eq!(commands.desks[&id].request.token, newest);
        commands.map_changed(&mut room);
        assert!(events(&mut rx).iter().any(|f| f["payload"]["requestId"] == "new" && f["payload"]["status"] == "cancelled"));
    }
}
