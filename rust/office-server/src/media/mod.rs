//! HTTP media authorization and bounded LiveKit work. None of these futures run
//! on the office actor's simulation turn.
mod endpoints;
mod jwt;
mod monitor;
mod reports;
mod service;
pub use endpoints::routes;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::{
    collections::BTreeMap,
    sync::{Arc, Mutex},
    time::{Duration, SystemTime, UNIX_EPOCH},
};
use tokio::sync::{Notify, Semaphore, watch};

pub const REQUEST_TIMEOUT: Duration = Duration::from_secs(2);
const MAX_REQUESTS: usize = 16;
const MEETING_TOKEN_TTL_SECONDS: u64 = 300;
const SPATIAL_TOKEN_TTL_SECONDS: u64 = 60;
const CHECK_TOKEN_TTL_SECONDS: u64 = 60;
const MAX_RESPONSE_BYTES: usize = 2 * 1024 * 1024;
pub use office_server::world::VoiceGrant as Grant;
#[derive(Default, Clone, Copy, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VoiceState {
    pub answers: Option<bool>,
    pub silent_since_ms: Option<u64>,
}
struct Credentials {
    url: String,
    key: String,
    secret: String,
}
#[cfg(test)]
#[derive(Default)]
struct MockTransport {
    replies: std::collections::VecDeque<(u16, Vec<u8>)>,
    delay: Duration,
    requests: Vec<(String, Value, Value)>,
}
pub struct Media {
    #[cfg(test)]
    mock: Mutex<Option<MockTransport>>,
    credentials: Option<Credentials>,
    internal_url: String,
    metrics_url: Option<String>,
    client: reqwest::Client,
    permits: Semaphore,
    state: Mutex<VoiceState>,
    watched: Mutex<BTreeMap<String, u64>>,
    reports: Mutex<reports::Reports>,
    removals: Mutex<BTreeMap<Option<uuid::Uuid>, u64>>,
    removal_running: std::sync::atomic::AtomicBool,
    removal_wake: Notify,
}
pub fn unix_ms() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or_default()
}
impl Media {
    pub fn new(get: &impl Fn(&str) -> Option<String>) -> Result<Self, &'static str> {
        let credentials = match (get("LIVEKIT_URL"), get("LIVEKIT_API_KEY"), get("LIVEKIT_API_SECRET")) {
            (Some(url), Some(key), Some(secret)) if !url.is_empty() && !key.is_empty() && !secret.is_empty() => Some(Credentials { url, key, secret }),
            _ => None,
        };
        Ok(Self {
            #[cfg(test)]
            mock: Mutex::new(None),
            credentials,
            internal_url: get("LIVEKIT_INTERNAL_URL").unwrap_or_else(|| "http://livekit:7880".into()),
            metrics_url: get("LIVEKIT_METRICS_URL"),
            client: reqwest::Client::builder()
                .no_proxy()
                .redirect(reqwest::redirect::Policy::none())
                .timeout(REQUEST_TIMEOUT)
                .build()
                .map_err(|_| "Could not create media client.")?,
            permits: Semaphore::new(MAX_REQUESTS),
            state: Mutex::new(VoiceState::default()),
            watched: Mutex::new(BTreeMap::new()),
            reports: Mutex::new(Default::default()),
            removals: Mutex::new(Default::default()),
            removal_running: std::sync::atomic::AtomicBool::new(false),
            removal_wake: Notify::new(),
        })
    }
    pub fn current(&self) -> VoiceState {
        self.state.lock().map(|s| *s).unwrap_or_default()
    }
    pub fn word(&self) -> &'static str {
        match self.current().answers {
            Some(true) => "ready",
            Some(false) => "unavailable",
            None => "unknown",
        }
    }
    pub fn configured(&self) -> bool {
        self.credentials.is_some()
    }
    pub fn token(&self, grant: &Grant, publish: bool) -> Result<Value, &'static str> {
        self.token_at(grant, publish, unix_ms() / 1000)
    }
    fn token_at(&self, grant: &Grant, publish: bool, now_s: u64) -> Result<Value, &'static str> {
        let c = self.credentials.as_ref().ok_or("LiveKit is not configured.")?;
        let token = jwt::sign(
            &c.key,
            &c.secret,
            jwt::spatial_claims(&grant.username, &grant.identity, &grant.room_name, publish),
            now_s,
            if grant.kind == "meeting" { MEETING_TOKEN_TTL_SECONDS } else { SPATIAL_TOKEN_TTL_SECONDS },
        )?;
        if let Ok(mut watched) = self.watched.lock() {
            watched.insert(grant.room_name.clone(), unix_ms() + monitor::EMPTY_ROOM_WATCH_MS);
        }
        Ok(json!({"url":c.url,"roomName":grant.room_name,"token":token}))
    }
    pub fn check_tickets(&self) -> Result<Value, &'static str> {
        self.check_at(&format!("check-{}", uuid::Uuid::new_v4().simple()), unix_ms() / 1000)
    }
    fn check_at(&self, room: &str, now_s: u64) -> Result<Value, &'static str> {
        let c = self.credentials.as_ref().ok_or("LiveKit is not configured.")?;
        let mint = |id| jwt::sign(&c.key, &c.secret, jwt::check_claims(id, room), now_s, CHECK_TOKEN_TTL_SECONDS);
        Ok(json!({"url":c.url,"speak":mint("speak")?,"listen":mint("listen")?}))
    }
    pub fn start(self: &Arc<Self>, directory: crate::directory::Directory, stop: watch::Receiver<bool>) {
        monitor::start(self.clone(), directory, stop);
    }
}
