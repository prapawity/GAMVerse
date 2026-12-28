use super::*;
use crate::{
    App,
    actor::Command,
    admission::cookie_hash,
    config::{QUERY_TIMEOUT, office_id},
    database,
};
use axum::{
    Json, Router,
    body::Bytes,
    extract::{Path, State},
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    routing::post,
};
use tokio::{sync::oneshot, time::timeout};
use uuid::Uuid;
const DENIED: &str = "The target is no longer in your voice zone or your access changed.";
pub fn routes() -> Router<App> {
    Router::new().route("/media/{operation}", post(endpoint))
}
fn error(code: u16, message: &str) -> Response {
    (StatusCode::from_u16(code).unwrap_or(StatusCode::SERVICE_UNAVAILABLE), Json(json!({"error":message}))).into_response()
}
fn record(v: &Value) -> bool {
    v.is_object()
}
fn text(v: &Value) -> bool {
    v.as_str().is_some_and(|s| !s.is_empty() && s.encode_utf16().count() <= 512 && !s.chars().any(|c| c <= '\u{1f}' || c == '\u{7f}'))
}
fn spatial(v: &Value) -> bool {
    if !record(v) || !text(&v["officeId"]) {
        return false;
    }
    for key in ["roomKey", "zoneId"] {
        if v.get(key).is_some() && !text(&v[key]) {
            return false;
        }
    }
    if v.get("mode").is_some() && !matches!(v["mode"].as_str(), Some("join" | "listen")) {
        return false;
    }
    if ["conversationId", "conversationGeneration", "roomIncarnationId"].iter().any(|k| v.get(*k).is_some()) {
        text(&v["conversationId"]) && text(&v["roomIncarnationId"]) && v["conversationGeneration"].as_u64().is_some_and(|n| n <= 9_007_199_254_740_991)
    } else {
        true
    }
}
fn matches_request(g: &Grant, kind: &str, v: &Value) -> bool {
    g.kind == kind
        && (kind == "proximity" || v[if kind == "meeting" { "roomKey" } else { "zoneId" }] == g.target_id)
        && (v.get("conversationId").is_none()
            || (v["conversationId"] == g.conversation_id && v["conversationGeneration"] == g.generation && v["roomIncarnationId"] == g.room_incarnation_id))
}
fn binding(g: &Grant) -> (&str, &str, &str, &str, u64, bool) {
    (&g.kind, &g.target_id, &g.conversation_id, &g.room_name, g.generation, g.available)
}
async fn account(app: &App, hash: &str, office: Uuid) -> Result<Option<database::Account>, Response> {
    let Some(pool) = &app.pool else { return Ok(None) };
    match timeout(QUERY_TIMEOUT, database::accounts(pool, office, &[hash.into()], true)).await {
        Ok(Ok(mut accounts)) => Ok(accounts.remove(hash)),
        _ => Err(error(503, "This did not work. Try again.")),
    }
}
async fn grant(app: &App, office: Uuid, hash: &str, operation: &str) -> Result<Option<Grant>, Response> {
    let unavailable =
        || error(503, if operation == "private" { "Room access service is unavailable. Try again." } else { "Conversation media is temporarily unavailable." });
    let rooms = app.directory.offices(Some(office)).await.ok_or_else(unavailable)?;
    for room in rooms {
        let (tx, rx) = oneshot::channel();
        room.controls.try_send(Command::MediaGrant { hash: hash.into(), require_admin: operation == "moderate-all", reply: tx }).map_err(|_| unavailable())?;
        let value = timeout(QUERY_TIMEOUT, rx).await.ok().and_then(Result::ok).and_then(Result::ok).ok_or_else(unavailable)?;
        if value.is_some() {
            return Ok(value);
        }
    }
    Ok(None)
}
async fn endpoint(State(app): State<App>, Path(operation): Path<String>, headers: HeaderMap, body: Bytes) -> Response {
    let v: Value = match if body.is_empty() { Ok(json!({})) } else { serde_json::from_slice(&body) } {
        Ok(v) => v,
        Err(_) => return error(400, "Request body must be valid JSON."),
    };
    let Some(hash) = cookie_hash(&headers) else { return error(401, "Authentication required.") };
    let session = match account(&app, &hash, Uuid::nil()).await {
        Ok(Some(s)) => s,
        Ok(None) => return error(401, "Authentication required."),
        Err(e) => return if operation == "moderate" { error(503, "Could not mute media in this voice zone.") } else { e },
    };
    if operation == "problem" {
        return problem(&app, &session.username, &v).await;
    }
    let office = v["officeId"].as_str().and_then(office_id);
    if operation == "check" {
        if v.as_object().is_none_or(|m| m.len() != 1) || office.is_none() {
            return error(400, "Invalid connection check.");
        }
    } else if operation == "moderate" {
        if !moderation_request(&v) {
            return error(400, "Office and a valid media source and target are required.");
        }
    } else if operation != "spotlight-token" {
        if !matches!(operation.as_str(), "proximity-token" | "meeting-token" | "private-token") {
            return StatusCode::NOT_FOUND.into_response();
        }
        if !spatial(&v) {
            return error(400, "Invalid conversation request.");
        }
    }
    let Some(office) = office else {
        return if operation == "spotlight-token" {
            error(403, "Office access denied.")
        } else if operation == "moderate" {
            error(503, "Could not mute media in this voice zone.")
        } else {
            error(503, "This did not work. Try again.")
        };
    };
    let current = match account(&app, &hash, office).await {
        Ok(Some(a)) if a.username == session.username && a.role.is_some() => a,
        Ok(_) => return error(403, if operation == "moderate" { DENIED } else { "Office access denied." }),
        Err(e) => return if operation == "moderate" { error(503, "Could not mute media in this voice zone.") } else { e },
    };
    if operation == "spotlight-token" {
        return spotlight(&app, &hash, office, &session.username, &v).await;
    }
    if operation == "check" {
        let wait = app.config.media.reports.lock().map(|mut r| r.limit(&session.username, true, unix_ms())).unwrap_or(60);
        if wait > 0 {
            return (StatusCode::TOO_MANY_REQUESTS,Json(json!({"error":format!("You have just tested. Try again in {} {}.",if wait<60{wait}else{wait.div_ceil(60)},if wait<60{if wait==1{"second"}else{"seconds"}}else if wait.div_ceil(60)==1{"minute"}else{"minutes"}),"retryAfterSeconds":wait}))).into_response();
        }
        return match app.config.media.check_tickets() {
            Ok(mut tickets) => {
                app.config.media.look().await;
                tickets["voiceAnswers"] = json!(app.config.media.current().answers);
                Json(tickets).into_response()
            }
            Err(_) => error(503, "Voice is not available."),
        };
    }
    if operation == "moderate" {
        return moderate(&app, &hash, office, &current, &v).await;
    }
    let kind = operation.trim_end_matches("-token");
    let before = match grant(&app, office, &hash, kind).await {
        Ok(Some(g)) if matches_request(&g, kind, &v) && g.username == session.username => g,
        Ok(_) => return error(403, "Conversation access changed."),
        Err(e) => return e,
    };
    if !before.available {
        return error(503, "Conversation media is temporarily unavailable.");
    }
    let mut token = match app.config.media.token(&before, v["mode"] != "listen") {
        Ok(t) => t,
        Err(e) => return error(503, e),
    };
    match account(&app, &hash, office).await {
        Ok(Some(a)) if a.username == session.username && a.role.is_some() => {}
        Ok(_) => return error(403, "Conversation access changed."),
        Err(e) => return e,
    }
    match grant(&app, office, &hash, kind).await {
        Ok(Some(g))
            if binding(&g) == binding(&before)
                && g.room_incarnation_id == before.room_incarnation_id
                && g.identity == before.identity
                && g.username == before.username => {}
        Ok(_) => return error(403, "Conversation access changed."),
        Err(e) => return e,
    }
    if kind == "proximity" {
        token["groupId"] = json!(before.target_id)
    }
    Json(token).into_response()
}
async fn spotlight_context(app: &App, hash: &str, office: Uuid, publish: bool, track: bool) -> Result<Option<(String, String, String)>, Response> {
    let Some(rooms) = app.directory.offices(Some(office)).await else { return Err(error(503, "Spotlight service unavailable.")) };
    for room in rooms {
        let (tx, rx) = oneshot::channel();
        room.controls
            .try_send(Command::SpotlightGrant { hash: hash.into(), publish, track, reply: tx })
            .map_err(|_| error(503, "Spotlight service unavailable."))?;
        let result = timeout(QUERY_TIMEOUT, rx).await.ok().and_then(Result::ok).ok_or_else(|| error(503, "Spotlight service unavailable."))?;
        if result.is_some() {
            return Ok(result);
        }
    }
    Ok(None)
}
async fn spotlight_role(app: &App, office: Uuid, username: &str) -> Result<bool, Response> {
    let Some(pool) = &app.pool else { return Ok(false) };
    let read = async {
        let db = pool.get().await?;
        let row=db.query_opt("SELECT 1 FROM app_offices o LEFT JOIN app_office_memberships m ON m.office_id=o.id AND m.username=$2 WHERE o.id=$1 AND o.archived_at IS NULL AND (o.owner_username=$2 OR m.role IS NOT NULL)",&[&office,&username]).await?;
        Ok::<_, Box<dyn std::error::Error + Send + Sync>>(row.is_some())
    };
    match timeout(QUERY_TIMEOUT, read).await {
        Ok(Ok(allowed)) => Ok(allowed),
        _ => Err(error(503, "Spotlight service unavailable.")),
    }
}
async fn spotlight(app: &App, hash: &str, office: Uuid, username: &str, v: &Value) -> Response {
    match spotlight_role(app, office, username).await {
        Ok(true) => {}
        Ok(false) => return error(403, "Office access denied."),
        Err(e) => return e,
    }
    let publish = v["publish"] == true;
    let before = match spotlight_context(app, hash, office, publish, true).await {
        Ok(Some(g)) if g.0 == username => g,
        Ok(_) => return error(403, "Spotlight publish access denied."),
        Err(e) => return e,
    };
    let grant = Grant {
        username: before.0.clone(),
        identity: before.1.clone(),
        kind: "spotlight".into(),
        target_id: before.2.clone(),
        conversation_id: String::new(),
        room_incarnation_id: String::new(),
        generation: 0,
        room_name: format!("office-{office}-spotlight-{}", before.2),
        available: true,
        members: vec![],
    };
    let mut token = match app.config.media.token(&grant, publish) {
        Ok(token) => token,
        Err(_) => return error(503, "Spotlight service unavailable."),
    };
    match account(app, hash, office).await {
        Ok(Some(a)) if a.username == username && a.role.is_some() => {}
        Ok(_) => return error(403, "Spotlight access denied."),
        Err(_) => return error(503, "Spotlight service unavailable."),
    }
    match spotlight_role(app, office, username).await {
        Ok(true) => {}
        Ok(false) => return error(403, "Spotlight access denied."),
        Err(e) => return e,
    }
    match spotlight_context(app, hash, office, publish, false).await {
        Ok(Some(g)) if g == before => {}
        Ok(_) => return error(403, "Spotlight access denied."),
        Err(e) => return e,
    }
    token["epoch"] = json!(before.2);
    token["publish"] = json!(publish);
    Json(token).into_response()
}
fn moderation_request(v: &Value) -> bool {
    if !record(v) || !text(&v["officeId"]) || !matches!(v["source"].as_str(), Some("microphone" | "camera" | "screen_share")) {
        return false;
    }
    if v.get("all").is_some() && !v["all"].is_boolean() {
        return false;
    }
    if let Some(target) = v.get("targetUsername")
        && !target
            .as_str()
            .is_some_and(|s| (3..=24).contains(&s.len()) && s.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b"_.-".contains(&b)))
    {
        return false;
    }
    v["all"] == true || v["targetUsername"].is_string()
}
fn identities(g: &Grant, v: &Value) -> Vec<String> {
    g.members.iter().filter(|(user, id)| v["all"] == true || (id != &g.identity && v["targetUsername"] == *user)).map(|(_, id)| id.clone()).collect()
}
async fn moderate(app: &App, hash: &str, office: Uuid, user: &database::Account, v: &Value) -> Response {
    if v["all"] != true && v["targetUsername"] == user.username {
        return error(400, "Use your own media controls to manage your microphone or camera.");
    }
    let can = |a: &database::Account| a.role.is_some() && (v["all"] != true || matches!(a.role.as_deref(), Some("owner" | "admin" | "maintainer")));
    if !can(user) {
        return error(403, DENIED);
    }
    let operation = if v["all"] == true { "moderate-all" } else { "moderate" };
    let before = match grant(app, office, hash, operation).await {
        Ok(Some(g)) if g.available => g,
        Ok(_) => return error(403, DENIED),
        Err(_) => return error(503, "Could not mute media in this voice zone."),
    };
    let mut expected = identities(&before, v);
    expected.sort();
    if expected.is_empty() {
        return error(403, DENIED);
    }
    // List before the final authority check. A slow LiveKit response must
    // not let a former moderator mute a changed audience.
    let Ok(tracks) = app.config.media.tracks(&before.room_name, &expected, v["source"].as_str().unwrap_or_default()).await else {
        return error(503, "Could not mute media in this voice zone.");
    };
    match account(app, hash, office).await {
        Ok(Some(a)) if a.username == user.username && can(&a) => {}
        Ok(_) => return error(403, DENIED),
        Err(_) => return error(503, "Could not mute media in this voice zone."),
    }
    let after = match grant(app, office, hash, operation).await {
        Ok(Some(g)) if binding(&g) == binding(&before) && g.identity == before.identity && g.room_incarnation_id == before.room_incarnation_id => g,
        Ok(_) => return error(403, DENIED),
        Err(_) => return error(503, "Could not mute media in this voice zone."),
    };
    let mut actual = identities(&after, v);
    actual.sort();
    if expected != actual {
        return error(403, DENIED);
    }
    match tokio::time::timeout(QUERY_TIMEOUT, app.config.media.mute(&after.room_name, &tracks)).await {
        Ok(Ok(0)) => error(409, "No active track of that type was found in this voice zone."),
        Ok(Ok(count)) => Json(json!({"mutedTracks":count})).into_response(),
        _ => {
            crate::log("error", "voice.media.moderation.failed", json!({}));
            error(503, "Could not mute media in this voice zone.")
        }
    }
}
async fn problem(app: &App, user: &str, v: &Value) -> Response {
    if v.as_object().is_none_or(|m| m.len() != 3 || m.keys().any(|k| !matches!(k.as_str(), "reason" | "way" | "browser")))
        || !matches!(v["reason"].as_str(), Some("blocked" | "no-answer" | "no-sound"))
        || (!v["way"].is_null() && !matches!(v["way"].as_str(), Some("udp" | "tcp" | "turn-udp" | "turn-tcp" | "443")))
        || !matches!(v["browser"].as_str(), Some("chrome" | "edge" | "firefox" | "safari" | "other"))
    {
        return error(400, "Invalid voice report.");
    }
    let reason = v["reason"].as_str().unwrap_or_default();
    let first = match app.config.media.reports.lock() {
        Ok(mut r) => {
            if r.limit(user, false, unix_ms()) > 0 {
                return error(429, "Too many voice reports.");
            }
            r.count(user, reason, unix_ms())
        }
        Err(_) => return error(503, "The voice report was not stored."),
    };
    let Some(first) = first else { return StatusCode::NO_CONTENT.into_response() };
    crate::log("info", "media.connect.failed", v.clone());
    let stored = async {
        let pool = app.pool.as_ref().ok_or("No database")?;
        let db = pool.get().await?;
        let mut report = v.clone();
        report["first"] = json!(first);
        db.execute("INSERT INTO app_runtime_diagnostics(source, code, metrics) VALUES ('browser', 'media_error', $1::text::jsonb)", &[&report.to_string()])
            .await?;
        Ok::<_, Box<dyn std::error::Error + Send + Sync>>(())
    };
    if matches!(timeout(QUERY_TIMEOUT, stored).await, Ok(Ok(()))) {
        StatusCode::NO_CONTENT.into_response()
    } else {
        if let Ok(mut r) = app.config.media.reports.lock() {
            r.undo(user, reason, first);
        }
        error(503, "The voice report was not stored.")
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn validation_matches_shared_binding_and_media_request_rules() {
        for v in [
            json!({"officeId":"office"}),
            json!({"officeId":"office","mode":"listen"}),
            json!({"officeId":"office","conversationId":"id","conversationGeneration":0,"roomIncarnationId":"room"}),
        ] {
            assert!(spatial(&v));
        }
        for v in [
            json!({}),
            json!({"officeId":"office","mode":"off"}),
            json!({"officeId":"office","conversationId":"id"}),
            json!({"officeId":"office","zoneId":null}),
        ] {
            assert!(!spatial(&v));
        }
        assert!(moderation_request(&json!({"officeId":"office","source":"camera","targetUsername":"bob"})));
        assert!(!moderation_request(&json!({"officeId":"office","source":"camera","targetUsername":"Bob"})));
    }
}

#[cfg(test)]
mod authorization_tests {
    use super::*;
    use std::sync::Arc;
    use tokio::sync::{Semaphore, watch};
    #[tokio::test]
    async fn every_media_endpoint_requires_a_current_sign_in() {
        let settings = Arc::new(crate::config::Settings::read(|_| None).unwrap());
        let (_tx, stop) = watch::channel(false);
        let (directory, _task) = crate::directory::Directory::start(settings.clone(), None, stop.clone());
        let app = App { config: settings, directory, pool: None, stop, sockets: Arc::new(Semaphore::new(1)) };
        for operation in ["meeting-token", "private-token", "proximity-token", "spotlight-token", "moderate", "check", "problem"] {
            for cookie in [None, Some("gv_session=expired-or-revoked")] {
                let mut headers = HeaderMap::new();
                if let Some(value) = cookie {
                    headers.insert("cookie", value.parse().unwrap());
                }
                let response = endpoint(State(app.clone()), Path(operation.into()), headers, Bytes::from_static(b"{}")).await;
                assert_eq!(response.status(), StatusCode::UNAUTHORIZED, "{operation}");
            }
        }
    }
    #[test]
    fn stale_target_incarnation_generation_or_missing_member_cannot_mint() {
        let grant = Grant {
            username: "alice".into(),
            identity: "alice-0123456789abcdef".into(),
            kind: "private".into(),
            target_id: "desk".into(),
            conversation_id: "talk".into(),
            room_incarnation_id: "room".into(),
            generation: 2,
            room_name: "office-1-zone-a".into(),
            available: true,
            members: vec![("alice".into(), "alice-0123456789abcdef".into()), ("bob".into(), "bob-0123456789abcdef".into())],
        };
        let request = json!({"officeId":"office","zoneId":"desk","conversationId":"talk","conversationGeneration":2,"roomIncarnationId":"room"});
        assert!(matches_request(&grant, "private", &request));
        for (field, value) in
            [("zoneId", json!("other")), ("conversationId", json!("other")), ("conversationGeneration", json!(3)), ("roomIncarnationId", json!("old"))]
        {
            let mut stale = request.clone();
            stale[field] = value;
            assert!(!matches_request(&grant, "private", &stale));
        }
        assert_eq!(identities(&grant, &json!({"targetUsername":"bob"})), vec!["bob-0123456789abcdef"]);
        assert!(identities(&grant, &json!({"targetUsername":"stranger"})).is_empty());
        assert_eq!(identities(&grant, &json!({"all":true})).len(), 2);
    }
}
