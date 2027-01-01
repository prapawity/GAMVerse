use crate::{
    admission::{NO_ACCESS, Refusal, SIGN_IN},
    config::{QUERY_TIMEOUT, Settings},
    log,
};
use deadpool_postgres::{Manager, Pool, Runtime};
use serde_json::{Value, json};
use std::{collections::HashMap, sync::Arc};
use tokio::time::timeout;
use tokio_postgres::Row;
use uuid::Uuid;

const SCHEMA_VERSION: i32 = 63;
const DAY_MS: i64 = 86_400_000;
pub type StoreResult<T> = Result<T, Box<dyn std::error::Error + Send + Sync>>;
pub type Accounts = HashMap<String, Account>;
pub type Activity = (String, &'static str, Option<Arc<str>>);

pub struct Account {
    pub username: String,
    pub role: Option<String>,
    pub profile: Value,
}

impl Account {
    pub fn require_member(&self) -> Result<(), Refusal> {
        if self.profile["characterId"].as_str().is_none_or(str::is_empty) {
            return Err(Refusal::access("Choose your character before entering the office."));
        }
        self.role.as_ref().map(|_| ()).ok_or_else(|| Refusal::access(NO_ACCESS))
    }
}

pub fn pool(settings: &Settings) -> StoreResult<Option<Pool>> {
    let Some((config, tls)) = settings.database.clone() else { return Ok(None) };
    let pool = Pool::builder(Manager::new(config, tls))
        .max_size(settings.pool_max)
        .runtime(Runtime::Tokio1)
        .wait_timeout(Some(QUERY_TIMEOUT))
        .create_timeout(Some(QUERY_TIMEOUT))
        .recycle_timeout(Some(QUERY_TIMEOUT))
        .build()?;
    Ok(Some(pool))
}

pub fn startup_error(error: Box<dyn std::error::Error + Send + Sync>) -> &'static str {
    // tokio-postgres has no is_tls(). Match its fixed error category, never log its source or server text.
    if let Some(deadpool_postgres::PoolError::Backend(pg)) = error.downcast_ref()
        && pg.to_string() == "error performing TLS handshake"
    {
        return "PostgreSQL refused TLS or the TLS handshake failed. Check the CA, server name and client certificate.";
    }
    "PostgreSQL unavailable or schema older than 53."
}

// Node owns migrations, including the migration ledger itself. A missing version is not a usable database.
pub async fn ready(pool: Option<&Pool>) -> StoreResult<()> {
    let Some(pool) = pool else { return Ok(()) };
    timeout(QUERY_TIMEOUT, async {
        let db = pool.get().await?;
        let row = db.query_one("SELECT count(*)::int FROM app_schema_migrations WHERE version BETWEEN 1 AND $1", &[&SCHEMA_VERSION]).await?;
        if row.try_get::<_, i32>(0)? != SCHEMA_VERSION {
            return Err(format!("Schema is behind version {SCHEMA_VERSION}.").into());
        }
        Ok::<(), Box<dyn std::error::Error + Send + Sync>>(())
    })
    .await?
}

const READ_ACCESS: &str = "
    SELECT s.token_hash, u.username, u.nickname, u.is_maintainer,
      COALESCE('custom-' || u.custom_character_model_id::text,u.character_id) AS character_id,
      floor(extract(epoch from s.created_at)*1000)::bigint AS created_ms,
      floor(extract(epoch from s.expires_at)*1000)::bigint AS expires_ms,
      floor(extract(epoch from now())*1000)::bigint AS now_ms,
      o.owner_username, m.role, a.status, a.custom_status_text, a.custom_status_emoji,
      floor(extract(epoch from a.custom_status_expires_at)*1000)::bigint AS status_ms
    FROM app_sessions s JOIN app_users u USING (username)
    LEFT JOIN app_offices o ON o.id=$1 AND o.archived_at IS NULL
    LEFT JOIN app_office_memberships m ON m.office_id=o.id AND m.username=u.username
    LEFT JOIN app_office_user_availability a ON a.office_id=o.id AND a.username=u.username
    WHERE s.token_hash=ANY($2::bpchar[]) AND s.revoked_at IS NULL
      AND s.expires_at>now() AND u.suspended_at IS NULL";

fn role(username: &str, maintainer: bool, owner: Option<&str>, membership: Option<String>) -> Option<String> {
    let owner = owner?;
    if maintainer {
        Some("maintainer".into())
    } else if owner == username {
        Some("owner".into())
    } else {
        membership.filter(|role| matches!(role.as_str(), "user" | "admin"))
    }
}

fn account(row: &Row) -> StoreResult<Account> {
    let username: String = row.try_get("username")?;
    let role = role(&username, row.try_get("is_maintainer")?, row.try_get("owner_username")?, row.try_get("role")?);
    let until = row.try_get::<_, Option<i64>>("status_ms")?.unwrap_or_default();
    let expired = until != 0 && until <= row.try_get("now_ms")?;
    let status_field =
        |name: &str| -> StoreResult<String> { Ok(if expired { String::new() } else { row.try_get::<_, Option<String>>(name)?.unwrap_or_default() }) };
    let profile = json!({"username":username,"role":role,"nickname":row.try_get::<_,Option<String>>("nickname")?,
        "characterId":row.try_get::<_,Option<String>>("character_id")?,
        "status":row.try_get::<_,Option<&str>>("status")?.unwrap_or("available"),
        "customStatusText":status_field("custom_status_text")?,"customStatusEmoji":status_field("custom_status_emoji")?,
        "customStatusExpiresAtMs":if expired{0}else{until}});
    Ok(Account { username, role, profile })
}

fn extension(created: i64, expires: i64, now: i64) -> Option<i64> {
    let end = now.saturating_add(7 * DAY_MS).min(created.saturating_add(90 * DAY_MS));
    (end.saturating_sub(expires) >= DAY_MS).then_some(end)
}

pub async fn accounts(pool: &Pool, office: Uuid, hashes: &[String], extend: bool) -> StoreResult<Accounts> {
    let db = pool.get().await?;
    let rows = db.query(READ_ACCESS, &[&office, &hashes]).await?;
    let mut accounts = HashMap::new();
    for row in rows {
        let hash: String = row.try_get("token_hash")?;
        if extend
            && let Some(end) = extension(row.try_get("created_ms")?, row.try_get("expires_ms")?, row.try_get("now_ms")?)
            && db
                .execute(
                    "UPDATE app_sessions SET expires_at=to_timestamp($2::bigint/1000.0)
                WHERE token_hash=$1 AND revoked_at IS NULL AND expires_at>now()
                AND expires_at<to_timestamp($2::bigint/1000.0)",
                    &[&hash, &end],
                )
                .await
                .is_err()
        {
            log("error", "session.extend.failed", json!({}));
        }
        accounts.insert(hash, account(&row)?);
    }
    Ok(accounts)
}

pub async fn admission(pool: Option<&Pool>, office: Uuid, hash: &String) -> Result<Account, Refusal> {
    let Some(pool) = pool else { return Err(Refusal(401, SIGN_IN.into())) };
    let Ok(Ok(mut accounts)) = timeout(QUERY_TIMEOUT, accounts(pool, office, std::slice::from_ref(hash), true)).await else {
        log("error", "office.admission.failed", json!({"officeId":office.to_string()}));
        return Err(Refusal::unavailable());
    };
    let account = accounts.remove(hash).ok_or_else(|| Refusal(401, SIGN_IN.into()))?;
    account.require_member()?;
    Ok(account)
}

pub async fn activity(pool: &Pool, office: Uuid, username: &str, kind: &str, location: Option<&str>) -> StoreResult<()> {
    let db = pool.get().await?;
    if matches!(kind, "office.join" | "refresh") {
        db.execute(
            "UPDATE app_users SET last_active_at=now() WHERE username=$1
            AND (last_active_at IS NULL OR last_active_at<now()-interval '24 hours')",
            &[&username],
        )
        .await?;
        db.execute(
            "UPDATE app_offices SET last_activity_at=now() WHERE id=$1
            AND (last_activity_at IS NULL OR last_activity_at<now()-interval '1 hour')",
            &[&office],
        )
        .await?;
    }
    if kind == "refresh" {
        return Ok(());
    }
    db.execute(
        "INSERT INTO app_office_activity(office_id,actor_username,activity_type,location_name) VALUES ($1,$2,$3,$4)",
        &[&office, &username, &kind, &location],
    )
    .await?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn readiness_covers_the_migrations_registered_by_node() {
        let registered: Vec<i32> = include_str!("../../../packages/server/src/infra/db.ts")
            .lines()
            .filter_map(|line| line.trim().strip_prefix("{ version: ")?.split_once(',')?.0.parse().ok())
            .collect();
        assert_eq!(registered, (1..=SCHEMA_VERSION).collect::<Vec<_>>());
    }
    #[test]
    fn role_precedence_and_archived_office() {
        assert_eq!(role("a", true, None, None), None);
        assert_eq!(role("a", true, Some("a"), None).as_deref(), Some("maintainer"));
        assert_eq!(role("a", false, Some("a"), Some("user".into())).as_deref(), Some("owner"));
        assert_eq!(role("a", false, Some("b"), Some("admin".into())).as_deref(), Some("admin"));
        assert_eq!(role("a", false, Some("b"), None), None);
    }
    #[test]
    fn extension_matches_seven_day_idle_one_day_step_and_ninety_day_cap() {
        assert_eq!(extension(0, 7 * DAY_MS, DAY_MS - 1), None);
        assert_eq!(extension(0, 7 * DAY_MS, DAY_MS), Some(8 * DAY_MS));
        assert_eq!(extension(0, 89 * DAY_MS, 88 * DAY_MS), Some(90 * DAY_MS));
        assert_eq!(extension(0, 90 * DAY_MS, 89 * DAY_MS), None);
    }
}
