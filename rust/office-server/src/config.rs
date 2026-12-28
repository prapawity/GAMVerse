use crate::pg_tls::{self, PgTls};
use std::{collections::HashSet, env, time::Duration};
use tokio_postgres::Config;
use uuid::Uuid;

pub const QUERY_TIMEOUT: Duration = Duration::from_secs(5);
const DEFAULT_CAPACITY: usize = 150;
const SEATS_PER_PERSON: usize = 3;
const PING_INTERVAL_MS: u64 = 3_000;
pub const TOKEN_MIN_BYTES: usize = 32;

pub struct Settings {
    pub fences: crate::fences::Registry,
    pub media: std::sync::Arc<crate::media::Media>,
    pub port: u16,
    pub node_env: String,
    pub origins: HashSet<String>,
    pub service_token: String,
    pub capacity: usize,
    pub trust_proxy: bool,
    pub ping_ms: u64,
    pub map_url: Option<String>,
    pub database: Option<(Config, PgTls)>,
    pub pool_max: usize,
    enabled: HashSet<String>,
}

pub fn office_id(value: &str) -> Option<Uuid> {
    let id = Uuid::try_parse(value).ok()?;
    (id.to_string() == value).then_some(id)
}

fn positive(value: Option<String>, default: usize, max: usize) -> Option<usize> {
    let Some(value) = value else { return Some(default) };
    let n = value.trim().parse::<f64>().ok()?;
    (n.fract() == 0. && n >= 1. && n <= max as f64).then_some(n as usize)
}

impl Settings {
    pub fn load() -> Result<Self, &'static str> {
        for key in ["DATABASE_URL", "PGSSLMODE", "PGSSLROOTCERT", "PGSSLCERT", "PGSSLKEY"] {
            if matches!(env::var(key), Err(env::VarError::NotUnicode(_))) {
                return Err("PostgreSQL URL and TLS settings must be UTF-8.");
            }
        }
        Self::read(|key| env::var(key).ok())
    }

    pub fn enabled(&self, id: &str) -> bool {
        self.capacity <= office_server::protocol::MAX_PEOPLE / SEATS_PER_PERSON
            && office_id(id).is_some()
            && (self.enabled.contains("all") || self.enabled.contains(id))
    }

    pub(crate) fn read(get: impl Fn(&str) -> Option<String>) -> Result<Self, &'static str> {
        let node_env = get("NODE_ENV").unwrap_or_else(|| "development".into());
        let production = node_env == "production";
        let service_token = get("INTERNAL_SERVICE_TOKEN").unwrap_or_default();
        let port = positive(get("PORT"), 2567, 65535).ok_or("Realtime PORT must be a valid port.")? as u16;
        if production && service_token.len() < TOKEN_MIN_BYTES {
            return Err("INTERNAL_SERVICE_TOKEN must contain at least 32 characters in production.");
        }
        let capacity = positive(get("ROOM_MAX_CLIENTS"), DEFAULT_CAPACITY, usize::MAX).ok_or("ROOM_MAX_CLIENTS must be a positive integer.")?;
        let pool_max = positive(get("DB_POOL_MAX"), 10, 100).ok_or("DB_POOL_MAX must be an integer between 1 and 100.")?;
        let database = database_config(&get)?;
        if production && database.is_none() {
            return Err("Set DATABASE_URL or PostgreSQL connection environment variables in production.");
        }
        let ping_ms = if node_env == "test" {
            positive(get("OFFICE_TEST_PING_MS"), PING_INTERVAL_MS as usize, 60_000).unwrap_or(PING_INTERVAL_MS as usize) as u64
        } else {
            PING_INTERVAL_MS
        };
        let origins = get("CLIENT_ORIGIN")
            .unwrap_or_else(|| "http://localhost:5173".into())
            .split(',')
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(String::from)
            .collect();
        let preference = get("OFFICE_PROTOCOL").unwrap_or_default();
        let enabled = if preference.trim() == "all" || preference.split(',').all(|s| office_id(s.trim()).is_some()) {
            preference.split(',').map(|s| s.trim().to_owned()).collect()
        } else {
            HashSet::new()
        };
        Ok(Self {
            fences: Default::default(),
            media: std::sync::Arc::new(crate::media::Media::new(&get)?),
            port,
            node_env,
            origins,
            service_token,
            capacity,
            pool_max,
            database,
            ping_ms,
            enabled,
            trust_proxy: get("TRUST_PROXY_HEADERS").as_deref() == Some("1"),
            map_url: get("FINISHED_MAP_URL"),
        })
    }
}

fn database_config(get: &impl Fn(&str) -> Option<String>) -> Result<Option<(Config, PgTls)>, &'static str> {
    let var = |name| get(name).filter(|v| !v.is_empty());
    let url = var("DATABASE_URL");
    let (mut pg, tls) = pg_tls::configure(url.as_deref(), get)?;
    if url.is_none() && var("PGHOST").is_none() && var("PGDATABASE").is_none() {
        return Ok(None);
    }
    if pg.get_hosts().is_empty() {
        pg.host(var("PGHOST").unwrap_or_else(|| "localhost".into()));
    }
    if pg.get_ports().is_empty() {
        pg.port(positive(var("PGPORT"), 5432, 65535).ok_or("Invalid PGPORT.")? as u16);
    }
    if pg.get_user().is_none()
        && let Some(user) = var("PGUSER").or_else(|| var("USER"))
    {
        pg.user(user);
    }
    if pg.get_password().is_none()
        && let Some(password) = var("PGPASSWORD")
    {
        pg.password(password);
    }
    if pg.get_dbname().is_none()
        && let Some(db) = var("PGDATABASE")
    {
        pg.dbname(db);
    }
    // Keep the caller's search_path (including the contract fixture's isolated schema).
    let options = pg.get_options().map(String::from).or_else(|| var("PGOPTIONS")).unwrap_or_default();
    pg.application_name("gammyverse-office").connect_timeout(QUERY_TIMEOUT).options(format!("{options} -c statement_timeout={}", QUERY_TIMEOUT.as_millis()));
    Ok(Some((pg, tls)))
}

#[cfg(test)]
mod tests {
    use super::*;
    fn load(pairs: &[(&str, &str)]) -> Result<Settings, &'static str> {
        Settings::read(|key| pairs.iter().find(|p| p.0 == key).map(|p| p.1.into()))
    }
    #[test]
    fn node_defaults_and_refusals() {
        let Ok(c) = load(&[]) else { panic!("defaults") };
        assert_eq!((c.port, c.capacity, c.pool_max, c.ping_ms), (2567, 150, 10, 3000));
        assert!(c.origins.contains("http://localhost:5173"));
        for invalid in [("PORT", "-1"), ("PORT", "0"), ("PORT", "65536"), ("PORT", "1.1"), ("ROOM_MAX_CLIENTS", "NaN"), ("DB_POOL_MAX", "101")] {
            assert!(load(&[invalid]).is_err());
        }
        let token = "t".repeat(32);
        assert!(load(&[("NODE_ENV", "production"), ("INTERNAL_SERVICE_TOKEN", &token)]).is_err());
        assert!(load(&[("NODE_ENV", "production"), ("PGHOST", "postgres")]).is_err());
        assert!(load(&[("NODE_ENV", "production"), ("PGHOST", "postgres"), ("INTERNAL_SERVICE_TOKEN", &token)]).is_ok());
        assert!(load(&[("DATABASE_URL", "postgres://user@localhost/db?sslmode=require")]).is_ok());
    }
    #[test]
    fn protocol_opt_in_is_all_or_a_valid_list() {
        let id = Uuid::new_v4().to_string();
        for (pref, capacity, enabled) in [("", 150, false), ("all", 342, false), ("all", 341, true), (&id, 150, true), (&format!("{id},typo"), 150, false)] {
            let Ok(c) = load(&[("OFFICE_PROTOCOL", pref), ("ROOM_MAX_CLIENTS", &capacity.to_string())]) else { panic!("settings") };
            assert_eq!(c.enabled(&id), enabled);
            assert!(!c.enabled("invalid"));
        }
    }
}
