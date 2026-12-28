mod actor;
mod admission;
mod config;
mod database;
mod directory;
mod fences;
mod http;
mod line;
mod map;
mod media;
mod metrics;
mod room;
mod sessions;
mod socket;

use config::Settings;
use deadpool_postgres::Pool;
use directory::Directory;
use serde_json::{Value, json};
use std::{
    io::Write,
    process::ExitCode,
    sync::{
        Arc, LazyLock,
        atomic::{AtomicU64, Ordering},
    },
    time::{Duration, Instant},
};
use time::OffsetDateTime;
use tokio::{
    net::TcpListener,
    signal,
    sync::{Semaphore, watch},
    time::timeout,
};

const STOP_LIMIT: Duration = Duration::from_secs(5);
const MAX_SOCKETS: u32 = 4096;
const ERROR_WINDOW_MINUTES: usize = 15;
static START: LazyLock<Instant> = LazyLock::new(Instant::now);
static ERRORS: [AtomicU64; ERROR_WINDOW_MINUTES] = [const { AtomicU64::new(0) }; ERROR_WINDOW_MINUTES];

fn now_ms() -> u64 {
    START.elapsed().as_millis() as u64
}

fn recent_errors() -> u64 {
    let minute = media::unix_ms() / 60_000;
    ERRORS
        .iter()
        .map(|bucket| bucket.load(Ordering::Relaxed))
        .filter(|value| minute.saturating_sub(value >> 32) < ERROR_WINDOW_MINUTES as u64)
        .map(|value| value & u32::MAX as u64)
        .sum()
}

#[track_caller]
fn log_fields(level: &str, name: &str, mut fields: Value) -> Value {
    if level == "error" {
        let message = fields.get("message").and_then(Value::as_str).unwrap_or(name);
        // Source location gives a safe call site without including a database
        // driver error, HTTP body, or URL that may contain credentials.
        fields["error"] = json!({"name":"RealtimeError","message":message,"stack":std::panic::Location::caller().to_string()});
    }
    fields["timestamp"] = json!(metrics::iso(OffsetDateTime::now_utc()));
    fields["service"] = json!("realtime");
    fields["level"] = json!(level);
    fields["event"] = json!(name);
    fields
}

#[track_caller]
fn log(level: &str, name: &str, fields: Value) {
    let fields = log_fields(level, name, fields);
    if level == "error" {
        let minute = media::unix_ms() / 60_000;
        let bucket = &ERRORS[minute as usize % ERROR_WINDOW_MINUTES];
        let _ = bucket
            .fetch_update(Ordering::Relaxed, Ordering::Relaxed, |prev| Some(if prev >> 32 == minute { prev.saturating_add(1) } else { (minute << 32) + 1 }));
        let _ = writeln!(std::io::stderr().lock(), "{fields}");
    } else {
        let _ = writeln!(std::io::stdout().lock(), "{fields}");
    }
}

#[derive(Clone)]
struct App {
    config: Arc<Settings>,
    directory: Directory,
    pool: Option<Pool>,
    stop: watch::Receiver<bool>,
    sockets: Arc<Semaphore>,
}

#[tokio::main(worker_threads = 4)]
async fn main() -> ExitCode {
    match run().await {
        Ok(()) => ExitCode::SUCCESS,
        Err(message) => {
            log("error", "service.start.failed", json!({"message":message}));
            ExitCode::FAILURE
        }
    }
}

async fn run() -> Result<(), &'static str> {
    let config = Arc::new(Settings::load()?);
    let pool = database::pool(&config).map_err(|_| "Could not create PostgreSQL pool.")?;
    database::ready(pool.as_ref()).await.map_err(|_| "PostgreSQL unavailable or incomplete migration ledger.")?;
    let (shutdown, stop) = watch::channel(false);
    let (directory, rooms) = Directory::start(config.clone(), pool.clone(), stop.clone());
    metrics::start(stop.clone());
    config.media.start(directory.clone(), stop.clone());
    config.media.begin_removal(pool.clone(), None);
    let sockets = Arc::new(Semaphore::new(MAX_SOCKETS as usize));
    let router = http::router(App { config: config.clone(), pool, directory, stop: stop.clone(), sockets: sockets.clone() });
    let bind = if config.node_env == "test" { "127.0.0.1" } else { "0.0.0.0" };
    let listener = TcpListener::bind((bind, config.port)).await.map_err(|_| "Could not listen on PORT.")?;
    log("info", "service.listening", json!({"port":config.port,"nodeEnv":config.node_env}));
    let mut stopping = stop;
    let server = axum::serve(listener, router)
        .with_graceful_shutdown(async move {
            let _ = stopping.wait_for(|stop| *stop).await;
        })
        .into_future();
    tokio::pin!(server);
    #[cfg(unix)]
    let mut terminate = signal::unix::signal(signal::unix::SignalKind::terminate()).map_err(|_| "Cannot handle SIGTERM.")?;
    let term = async {
        #[cfg(unix)]
        terminate.recv().await;
        #[cfg(not(unix))]
        std::future::pending::<()>().await;
    };
    tokio::select! {
        _ = term => {},
        _ = signal::ctrl_c() => {},
        result = &mut server => return result.map_err(|_| "HTTP listener failed."),
    }
    shutdown.send_replace(true);
    // One deadline covers HTTP, upgraded sockets and every room's activity drain.
    if timeout(STOP_LIMIT, async {
        let _ = server.await;
        let _permits = sockets.acquire_many(MAX_SOCKETS).await;
        if rooms.await.is_err() {
            log("error", "office.directory.failed", json!({}));
        }
    })
    .await
    .is_err()
    {
        log("info", "service.stop.forced", json!({"afterMs":STOP_LIMIT.as_millis(),"connectedPeople":MAX_SOCKETS as usize-sockets.available_permits()}));
    }
    Ok(())
}

#[cfg(test)]
mod room_tests;

#[test]
fn structured_log_fields_have_a_utc_timestamp_and_a_safe_error_location() {
    let event = log_fields("info", "office.client.left", json!({"officeId":"office","clientCount":1}));
    assert_eq!(event["service"], "realtime");
    assert_eq!(event["event"], "office.client.left");
    assert_eq!(event["level"], "info");
    assert_eq!(event["clientCount"], 1);
    let stamp = event["timestamp"].as_str().unwrap();
    assert_eq!(stamp.len(), 24);
    assert!(stamp.ends_with('Z'));
    assert!(event.get("error").is_none());
    let error = log_fields("error", "office.map.refresh.failed", json!({"officeId":"office"}));
    assert_eq!(error["error"]["message"], "office.map.refresh.failed");
    assert_eq!(error["error"]["name"], "RealtimeError");
    assert!(error["error"]["stack"].as_str().unwrap().contains("main.rs:"));
}
