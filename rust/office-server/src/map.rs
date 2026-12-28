//! Geometry changes retire the room. A desk assignment replaces the public map
//! and the affected access rules in place, without discarding live reservations.
use crate::{
    config::{Settings, TOKEN_MIN_BYTES},
    database::StoreResult,
};
use axum::body::Bytes;
use deadpool_postgres::Pool;
use office_server::{protocol::encode_server, world::FinishedMap};
use serde::Deserialize;
use serde_json::{Value, json};
use std::time::Duration;
use uuid::Uuid;

const EXPORT_LIMIT_BYTES: usize = 16 * 1024 * 1024;
const EXPORT_TIMEOUT: Duration = Duration::from_secs(10);
const CURRENT_SQL: &str = "
    SELECT COALESCE(m.config_version,1),COALESCE(m.desks_version,0),COALESCE(p.config_version,0),
        CASE WHEN v.ten_teams THEN 'ten-teams' WHEN v.state='village' THEN 'village' ELSE 'original' END
    FROM app_offices o
    LEFT JOIN app_office_map_layouts m ON m.office_id=o.id
    LEFT JOIN app_office_props p ON p.office_id=o.id
    LEFT JOIN app_office_village_states v ON v.office_id=o.id
    WHERE o.id=$1 AND o.archived_at IS NULL";

#[derive(Clone, Deserialize, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Versions {
    config_version: i32,
    desks_version: i32,
    props_version: i32,
    layout_kind: String,
}

impl Versions {
    pub fn same_geometry(&self, other: &Self) -> bool {
        self.config_version == other.config_version && self.props_version == other.props_version && self.layout_kind == other.layout_kind
    }
    pub async fn read(pool: &Pool, id: Uuid) -> StoreResult<Option<Self>> {
        let db = pool.get().await?;
        let Some(row) = db.query_opt(CURRENT_SQL, &[&id]).await? else { return Ok(None) };
        Ok(Some(Self { config_version: row.try_get(0)?, desks_version: row.try_get(1)?, props_version: row.try_get(2)?, layout_kind: row.try_get(3)? }))
    }
}
pub struct PublicMap {
    pub versions: Versions,
    pub sequence: u64,
    pub json: Bytes,
    pub event: Bytes,
    pub revision: Bytes,
    pub app_version: Bytes,
}

fn validate(id: Uuid, v: &Value) -> Option<Versions> {
    let versions = Versions::deserialize(v).ok()?;
    let manifest: Value = serde_json::from_str(include_str!("../../../packages/shared/package.json")).ok()?;
    (v["officeId"] == id.to_string()
        && v["version"] == 2
        && v["appVersion"] == manifest["version"]
        && versions.config_version >= 1
        && versions.props_version >= 0
        && versions.desks_version >= 0
        && matches!(versions.layout_kind.as_str(), "original" | "village" | "ten-teams")
        && v["map"]["configVersion"] == versions.config_version
        && v["map"]["desksVersion"] == versions.config_version.checked_add(versions.desks_version)?)
    .then_some(versions)
}

pub(crate) fn parse(id: Uuid, mut v: Value) -> Option<(PublicMap, FinishedMap)> {
    let versions = validate(id, &v)?;
    v.get("indoorVoiceAreas")?.as_array()?;
    let geometry = FinishedMap::parse(&v)?;
    let payload = v.get_mut("map")?.take();
    let sequence = payload.get("revision")?.as_u64()?;
    let json = serde_json::to_vec(&payload).ok()?.into();
    let event = |name: &str, payload: Value| encode_server(&json!({"type":"event","event":name,"payload":payload})).map(Bytes::from);
    let app_version = event("server-version", json!({"version":v["appVersion"]}))?;
    let revision = event("map-revision", json!({"revision":payload["revision"]}))?;
    Some((PublicMap { sequence, versions, json, event: event("office-map", payload)?, revision, app_version }, geometry))
}

pub async fn load(config: &Settings, id: Uuid, sequence: u64) -> StoreResult<(PublicMap, FinishedMap)> {
    let url = config.map_url.as_deref().ok_or("No finished map service.")?;
    if config.service_token.len() < TOKEN_MIN_BYTES {
        return Err("Internal access unavailable.".into());
    }
    let http = reqwest::Client::builder().no_proxy().redirect(reqwest::redirect::Policy::none()).timeout(EXPORT_TIMEOUT).build()?;
    let mut response = http.post(url).header("x-internal-service-token", &config.service_token).json(&json!({"officeId":id.to_string()})).send().await?;
    if response.status() != 200 {
        return Err("No finished map.".into());
    }
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await? {
        if bytes.len() + chunk.len() > EXPORT_LIMIT_BYTES {
            return Err("Finished map too large.".into());
        }
        bytes.extend_from_slice(&chunk);
    }
    // Large maps must not monopolise a Tokio worker while offices are ticking.
    tokio::task::spawn_blocking(move || {
        let mut v: Value = serde_json::from_slice(&bytes).ok()?;
        *v.get_mut("map")?.get_mut("revision")? = json!(sequence);
        parse(id, v)
    })
    .await?
    .ok_or_else(|| "Invalid finished map.".into())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn only_desk_transfers_can_replace_the_public_map_without_retiring_geometry() {
        let original: Value = serde_json::from_str(include_str!("../tests/finished-map.json")).unwrap();
        let cached = Versions::deserialize(&original).unwrap();
        for key in ["configVersion", "propsVersion", "desksVersion", "layoutKind"] {
            let mut saved = original.clone();
            saved[key] = if key == "layoutKind" { json!("ten-teams") } else { json!(original[key].as_i64().unwrap() + 1) };
            let next = Versions::deserialize(&saved).unwrap();
            assert_ne!(cached, next, "{key}");
            assert_eq!(cached.same_geometry(&next), key == "desksVersion");
        }
    }

    #[test]
    fn wrong_office_revision_format_or_catalogue_never_opens() {
        let id = Uuid::new_v4();
        let manifest: Value = serde_json::from_str(include_str!("../../../packages/shared/package.json")).unwrap();
        let mut value = json!({"version":2,"officeId":id.to_string(),"configVersion":2,"desksVersion":1,
            "propsVersion":3,"layoutKind":"original","appVersion":manifest["version"],
            "map":{"configVersion":2,"desksVersion":3}});
        assert!(validate(id, &value).is_some());
        assert!(validate(Uuid::new_v4(), &value).is_none());
        assert!(parse(id, value.clone()).is_none());
        for key in ["version", "propsVersion", "desksVersion", "configVersion", "layoutKind", "appVersion"] {
            let mut invalid = value.clone();
            invalid[key] = json!(99);
            if key == "propsVersion" {
                invalid[key] = json!(-1);
            }
            assert!(validate(id, &invalid).is_none(), "{key}");
        }
        value["map"]["configVersion"] = json!(1);
        assert!(validate(id, &value).is_none());
    }
}
