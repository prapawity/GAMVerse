mod maps;
use crate::{
    App,
    actor::{Command, Handle},
    admission::{cookie_hash, internal},
    config::office_id,
    database, line, log, socket,
};
use axum::{
    Json, Router,
    body::Bytes,
    extract::Request,
    extract::{DefaultBodyLimit, Path, State},
    http::{HeaderMap, StatusCode, header},
    middleware::{self, Next},
    response::{IntoResponse, Response},
    routing::{get, post},
};
use serde_json::{Value, json};
use tokio::{
    sync::oneshot,
    time::{Duration, timeout},
};

const BODY_LIMIT_BYTES: usize = 8192;
const CONTROL_TIMEOUT: Duration = Duration::from_secs(5);
const UNAVAILABLE: StatusCode = StatusCode::SERVICE_UNAVAILABLE;

pub fn router(app: App) -> Router {
    let media = Router::new()
        .route("/media/office-protocol/{id}", get(preference))
        .route("/media/office-map/{id}", get(office_map))
        .merge(crate::media::routes())
        .layer(middleware::from_fn_with_state(app.clone(), cors));
    Router::new()
        .route("/health/live", get(|| async { Json(json!({"status":"ok","service":"realtime"})) }))
        .route("/health/ready", get(ready))
        .route("/internal/operations/metrics", get(metrics))
        .route("/internal/{group}/{action}", post(control))
        .route("/office-socket", get(socket::upgrade))
        .merge(media)
        .layer(DefaultBodyLimit::max(BODY_LIMIT_BYTES))
        .with_state(app)
}

async fn ready(State(app): State<App>) -> Response {
    let (code, body) = if *app.stop.borrow() {
        (UNAVAILABLE, json!({"status":"stopping","service":"realtime"}))
    } else if database::ready(app.pool.as_ref()).await.is_ok() {
        (StatusCode::OK, json!({"status":"ready","service":"realtime","voice":app.config.media.word()}))
    } else {
        (UNAVAILABLE, json!({"status":"unavailable","service":"realtime"}))
    };
    (code, Json(body)).into_response()
}

async fn cors(State(app): State<App>, request: Request, next: Next) -> Response {
    let origin = request.headers().get(header::ORIGIN).filter(|v| v.to_str().is_ok_and(|s| app.config.origins.contains(s))).cloned();
    let mut response = if request.method() != "GET" && request.headers().contains_key(header::ORIGIN) && origin.is_none() {
        error(StatusCode::FORBIDDEN, "Origin is not allowed.")
    } else if request.method() == "OPTIONS" {
        if origin.is_some() { StatusCode::NO_CONTENT } else { StatusCode::FORBIDDEN }.into_response()
    } else {
        next.run(request).await
    };
    let h = response.headers_mut();
    h.insert(header::CACHE_CONTROL, header::HeaderValue::from_static("no-store"));
    if let Some(origin) = origin {
        h.insert(header::ACCESS_CONTROL_ALLOW_ORIGIN, origin);
        h.append(header::VARY, header::HeaderValue::from_static("Origin"));
        h.insert(header::ACCESS_CONTROL_ALLOW_CREDENTIALS, header::HeaderValue::from_static("true"));
        h.insert(header::ACCESS_CONTROL_ALLOW_METHODS, header::HeaderValue::from_static("GET, POST, OPTIONS"));
        h.insert(header::ACCESS_CONTROL_ALLOW_HEADERS, header::HeaderValue::from_static("Content-Type, X-Model-Name, X-Model-Name-Encoded"));
    }
    response
}

async fn preference(State(app): State<App>, Path(id): Path<String>) -> Json<Value> {
    Json(json!({"version":u8::from(app.config.enabled(&id))}))
}

fn error(status: StatusCode, message: &str) -> Response {
    (status, Json(json!({"error":message}))).into_response()
}
fn bad(message: &str) -> Response {
    error(StatusCode::BAD_REQUEST, message)
}

async fn ask<T>(room: &Handle, command: impl FnOnce(oneshot::Sender<T>) -> Command) -> Option<T> {
    let (tx, rx) = oneshot::channel();
    room.controls.try_send(command(tx)).ok()?;
    timeout(CONTROL_TIMEOUT, rx).await.ok()?.ok()
}

pub(crate) async fn request_refresh(room: &Handle) -> Option<bool> {
    let (tx, rx) = oneshot::channel();
    room.controls.try_send(Command::Refresh(tx)).ok()?;
    timeout(crate::actor::refresh::REFRESH_TIMEOUT, rx).await.ok()?.ok()
}

async fn office_map(State(app): State<App>, Path(id): Path<String>, headers: HeaderMap) -> Response {
    let Some(hash) = cookie_hash(&headers) else { return error(StatusCode::UNAUTHORIZED, "Authentication required.") };
    let forbidden = || error(StatusCode::FORBIDDEN, "You are not in this office.");
    let Some(id) = office_id(&id) else { return forbidden() };
    let Some(rooms) = app.directory.offices(Some(id)).await else { return UNAVAILABLE.into_response() };
    let Some(room) = rooms.first() else { return forbidden() };
    match ask(room, |tx| Command::Map(hash, tx)).await {
        Some(Some(data)) => ([(header::CONTENT_TYPE, "application/json; charset=utf-8"), (header::VARY, "Accept-Encoding")], data).into_response(),
        Some(None) => forbidden(),
        None => error(UNAVAILABLE, "Could not read the office map."),
    }
}

async fn metrics(State(app): State<App>, headers: HeaderMap) -> Response {
    if !internal(&headers, &app.config.service_token) {
        return StatusCode::UNAUTHORIZED.into_response();
    }
    let Some(rooms) = app.directory.offices(None).await else { return UNAVAILABLE.into_response() };
    let mut people = 0;
    for room in &rooms {
        people += ask(room, Command::Count).await.unwrap_or_default();
    }
    (
        [(header::CACHE_CONTROL, "no-store")],
        Json(json!({
            "ready":app.pool.is_some() && database::ready(app.pool.as_ref()).await.is_ok(),
            "activeRoomCount":rooms.len(),"activeParticipantCount":people,
            "recentErrorCount":crate::recent_errors(),"runtime":crate::metrics::snapshot().await,"voice":app.config.media.current()
        })),
    )
        .into_response()
}

async fn control(State(app): State<App>, Path((group, action)): Path<(String, String)>, headers: HeaderMap, body: Bytes) -> Response {
    let body: Value = if body.is_empty() {
        json!({})
    } else if let Ok(value) = serde_json::from_slice(&body) {
        value
    } else {
        return bad("Request body must be valid JSON.");
    };
    if !internal(&headers, &app.config.service_token) {
        return StatusCode::UNAUTHORIZED.into_response();
    }
    if matches!((group.as_str(), action.as_str()), ("members", "recheck" | "kick" | "kick-account") | ("offices", "close")) {
        app.config.media.begin_removal(app.pool.clone(), body["officeId"].as_str().and_then(office_id));
    }
    let office = body["officeId"].as_str();
    let id = office.and_then(office_id);
    let user = body["username"].as_str().filter(|s| !s.is_empty());
    match (group.as_str(), action.as_str()) {
        ("members", "recheck" | "kick" | "bookings") => {
            let invalid = || bad("Username and a valid office id are required.");
            let Some(user) = user else { return invalid() };
            if body.get("officeId").is_some() && id.is_none() {
                return invalid();
            }
            let Some(rooms) = app.directory.offices(id).await else { return error(UNAVAILABLE, "Could not check this member.") };
            for room in rooms {
                let delivered = if action == "bookings" {
                    ask(&room, |tx| Command::Bookings(user.into(), tx)).await.is_some()
                } else {
                    ask(&room, |tx| Command::Check(user.into(), tx)).await == Some(true)
                };
                if !delivered {
                    log("error", "office.member.recheck.failed", json!({"officeId":office}));
                    return error(UNAVAILABLE, "Could not check this member.");
                }
            }
        }
        ("members", "kick-account") => {
            let Some(user) = user else { return bad("Username is required.") };
            let mut kicked = 0;
            let Some(rooms) = app.directory.offices(None).await else { return UNAVAILABLE.into_response() };
            for room in rooms {
                let Some(count) = ask(&room, |tx| Command::Kick(user.into(), tx)).await else { return UNAVAILABLE.into_response() };
                kicked += count;
            }
            let result = json!({"kickedClientCount":kicked});
            log("info", "account.sessions.kicked", result.clone());
            return Json(result).into_response();
        }
        ("offices", "map") => return maps::refresh(&app, office, id).await,
        ("offices", "desk-assignment") => return maps::assignment(&app, body).await,
        ("offices", "desk-zone") => return maps::zone(&app, &body, id).await,
        ("platform", "features") => return maps::features(&app, &body).await,
        ("offices", "close") => {
            if office.is_none() {
                return bad("Office id is required.");
            }
            log("info", "office.close.requested", json!({"officeId":office}));
            let end = line::DELETED;
            if let Some(id) = id {
                let Some(rooms) = app.directory.offices(Some(id)).await else { return UNAVAILABLE.into_response() };
                for room in rooms {
                    if ask(&room, |tx| Command::Close(end, tx)).await.is_none() {
                        return error(UNAVAILABLE, "Could not refresh office map.");
                    }
                }
            }
        }
        ("offices", "people") => {
            let Some(id) = id else { return bad("A valid office id is required.") };
            let Some(rooms) = app.directory.offices(Some(id)).await else { return UNAVAILABLE.into_response() };
            let Some(room) = rooms.first() else { return Json(json!({"names":[],"people":[]})).into_response() };
            let Some(value) = ask(room, Command::People).await else { return UNAVAILABLE.into_response() };
            return Json(value).into_response();
        }
        _ => return StatusCode::NOT_FOUND.into_response(),
    }
    StatusCode::NO_CONTENT.into_response()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{config::Settings, directory::Directory};
    use std::sync::Arc;
    use tokio::sync::{Semaphore, watch};

    const TOKEN: &str = "internal_test_credential_for_local_http";
    fn fixture() -> (App, watch::Sender<bool>) {
        let settings = Settings::read(|k| (k == "INTERNAL_SERVICE_TOKEN").then(|| TOKEN.to_owned())).unwrap();
        let config = Arc::new(settings);
        let (tx, stop) = watch::channel(false);
        let (directory, _task) = Directory::start(config.clone(), None, stop.clone());
        (App { config, directory, stop, pool: None, sockets: Arc::new(Semaphore::new(4)) }, tx)
    }

    #[tokio::test]
    async fn control_requires_the_service_credential_then_validates_the_request() {
        let (app, _stop) = fixture();
        let request = |path: &str, body: &str, secret: &str| {
            let (group, action) = path.split_once('/').unwrap();
            let mut headers = HeaderMap::new();
            headers.insert("x-internal-service-token", secret.parse().unwrap());
            control(State(app.clone()), Path((group.into(), action.into())), headers, Bytes::copy_from_slice(body.as_bytes()))
        };
        let valid = r#"{"officeId":"12345678-1234-1234-1234-123456789abc","username":"alice"}"#;
        for (action, status) in [
            ("offices/people", 200),
            ("offices/map", 204),
            ("offices/close", 204),
            ("members/kick-account", 200),
            ("members/kick", 204),
            ("members/recheck", 204),
            ("members/bookings", 204),
        ] {
            assert_eq!(request(action, valid, "incorrect").await.status(), 401);
            assert_eq!(request(action, "{}", TOKEN).await.status(), 400);
            assert_eq!(request(action, valid, TOKEN).await.status(), status);
        }
        for (action, body, status) in [
            ("offices/desk-assignment", r#"{"action":"status","officeId":"12345678-1234-1234-1234-123456789abc"}"#, 200),
            ("offices/desk-zone", r#"{"zoneId":"desk","name":"Studio","ownerUsername":"","officeId":"12345678-1234-1234-1234-123456789abc"}"#, 204),
            ("platform/features", r#"{"mapEditing":"true","propEditing":"false"}"#, 204),
        ] {
            assert_eq!(request(action, body, "incorrect").await.status(), 401);
            assert_eq!(request(action, "{}", TOKEN).await.status(), 400);
            assert_eq!(request(action, body, TOKEN).await.status(), status);
        }
        assert_eq!(request("members/recheck", r#"{"username":"alice","officeId":null}"#, TOKEN).await.status(), 400);
        assert_eq!(request("members/recheck", "{", "incorrect").await.status(), 400);
        assert_eq!(metrics(State(app), HeaderMap::new()).await.status(), 401);
    }

    #[tokio::test]
    async fn operations_metrics_have_the_service_contract_even_without_a_database() {
        let (app, _stop) = fixture();
        let mut headers = HeaderMap::new();
        headers.insert("x-internal-service-token", TOKEN.parse().unwrap());
        let response = metrics(State(app), headers).await;
        assert_eq!(response.status(), 200);
        assert_eq!(response.headers()[header::CACHE_CONTROL], "no-store");
        let bytes = axum::body::to_bytes(response.into_body(), 16_384).await.unwrap();
        let body: Value = serde_json::from_slice(&bytes).unwrap();
        assert_eq!(body.as_object().unwrap().len(), 6);
        assert_eq!(body["ready"], false);
        assert_eq!(body["activeRoomCount"], 0);
        assert_eq!(body["activeParticipantCount"], 0);
        assert!(body["recentErrorCount"].is_u64());
        assert_eq!(body["voice"], json!({"answers":null,"silentSinceMs":null}));
        assert_eq!(body["runtime"]["instrumentationVersion"], 4);
    }

    #[tokio::test]
    async fn assignment_status_prepare_recover_and_cancellation_follow_the_internal_contract() {
        let (app, _stop) = fixture();
        let id = uuid::Uuid::new_v4();
        let mut operation = crate::fences::tests::sample(id);
        operation.deadline_at_ms = crate::media::unix_ms() + 9000;
        let mut prepare = json!(operation);
        prepare["action"] = "prepare".into();
        let status = json!({"action":"status","officeId":id.to_string()});
        let mut invalid = prepare.clone();
        invalid["zoneIds"] = json!(["studio", "studio"]);
        assert_eq!(maps::assignment(&app, invalid).await.status(), 400);
        for _ in 0..2 {
            assert_eq!(maps::assignment(&app, prepare.clone()).await.status(), 204);
        }
        let current = maps::assignment(&app, status.clone()).await;
        let bytes = axum::body::to_bytes(current.into_body(), 4096).await.unwrap();
        assert_eq!(serde_json::from_slice::<Value>(&bytes).unwrap(), json!({"operation":prepare,"appliedConfigVersion":null}));
        let mut recovery = prepare.clone();
        recovery["action"] = "recover".into();
        assert_eq!(maps::assignment(&app, recovery).await.status(), 204);
        assert_eq!(maps::assignment(&app, prepare).await.status(), 409);
        let cleared = maps::assignment(&app, status).await;
        let bytes = axum::body::to_bytes(cleared.into_body(), 4096).await.unwrap();
        assert_eq!(serde_json::from_slice::<Value>(&bytes).unwrap(), json!({"operation":null,"appliedConfigVersion":null}));
    }
    #[tokio::test]
    async fn a_cookie_alone_cannot_read_an_office_map_and_shutdown_lowers_readiness() {
        let (app, stop) = fixture();
        let id = Path(uuid::Uuid::new_v4().to_string());
        let mut headers = HeaderMap::new();
        assert_eq!(office_map(State(app.clone()), Path(id.0.clone()), headers.clone()).await.status(), 401);
        headers.insert("cookie", "gv_session=somebody".parse().unwrap());
        assert_eq!(office_map(State(app.clone()), id, headers).await.status(), 403);
        assert_eq!(ready(State(app.clone())).await.status(), 200);
        stop.send_replace(true);
        assert_eq!(ready(State(app)).await.status(), 503);
    }
}
