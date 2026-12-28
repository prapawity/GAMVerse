use super::*;
use crate::{
    fences::{self, Fence},
    map,
    media::unix_ms,
};
use uuid::Uuid;

pub(super) async fn refresh(app: &App, office: Option<&str>, id: Option<Uuid>) -> Response {
    if office.is_none() {
        return bad("Office id is required.");
    }
    let Some(id) = id else { return StatusCode::NO_CONTENT.into_response() };
    let failure = || error(UNAVAILABLE, "Could not refresh office map.");
    let Some(rooms) = app.directory.offices(Some(id)).await else { return failure() };
    if rooms.is_empty() && app.config.fences.state().current(id).is_some() {
        // A commit may complete after the last participant left. Only clear
        // a fence after observing the committed desk counter.
        let Some(pool) = app.pool.as_ref() else { return failure() };
        let Ok(Ok(Some(version))) = timeout(CONTROL_TIMEOUT, map::Versions::read(pool, id)).await else { return failure() };
        let mut state = app.config.fences.state();
        if state.version(id).is_none() {
            state.applied(id, version.desks());
        }
    }
    for room in rooms {
        if request_refresh(&room).await != Some(true) {
            return failure();
        }
    }
    StatusCode::NO_CONTENT.into_response()
}

pub(super) async fn assignment(app: &App, body: Value) -> Response {
    let invalid = || bad("Invalid desk access operation.");
    let Some(id) = body["officeId"].as_str().and_then(fences::uuid) else { return invalid() };
    let registry = &app.config.fences;
    let prepare = match body["action"].as_str() {
        Some("status") => {
            let state = registry.state();
            let operation = state.current(id).map(|f| {
                let mut value = json!(f);
                value["action"] = "prepare".into();
                value
            });
            return Json(json!({"operation":operation,"appliedConfigVersion":state.version(id)})).into_response();
        }
        Some("prepare") => true,
        Some("rollback" | "recover") => false,
        _ => return invalid(),
    };
    let Ok(fence) = serde_json::from_value::<Fence>(body) else { return invalid() };
    if !fence.valid() {
        return invalid();
    }
    let operation = prepare.then(|| fence.operation_id.clone());
    if prepare {
        if let Err(reason) = registry.state().prepare(id, fence, unix_ms()) {
            return error(StatusCode::CONFLICT, reason);
        }
    } else if !registry.state().rollback(id, &fence, unix_ms()) {
        return StatusCode::NO_CONTENT.into_response();
    }
    // Install before looking up the room. An actor created during that
    // lookup sees the same barrier before it can process its first join.
    let failed = || error(UNAVAILABLE, "Desk access could not be secured.");
    let Some(rooms) = app.directory.offices(Some(id)).await else { return failed() };
    for room in rooms {
        match ask(&room, |tx| Command::Fence(operation.clone(), tx)).await {
            Some(true) => {}
            Some(false) if prepare => return error(UNAVAILABLE, fences::MEDIA_FAILED),
            _ => return failed(),
        }
    }
    StatusCode::NO_CONTENT.into_response()
}

pub(super) async fn features(app: &App, body: &Value) -> Response {
    let (Some(map), Some(props)) = (body["mapEditing"].as_str(), body["propEditing"].as_str()) else { return bad("Feature flags are required.") };
    let Some(frame) = map::event("platform-features", json!({"mapEditing":map=="true","propEditing":props=="true"})) else {
        return UNAVAILABLE.into_response();
    };
    let Some(rooms) = app.directory.offices(None).await else { return UNAVAILABLE.into_response() };
    for room in rooms {
        if ask(&room, |tx| Command::Features(frame.clone(), tx)).await.is_none() {
            return UNAVAILABLE.into_response();
        }
    }
    StatusCode::NO_CONTENT.into_response()
}

pub(super) async fn zone(app: &App, body: &Value, id: Option<Uuid>) -> Response {
    let (Some(_), Some(zone), Some(name), Some(owner)) =
        (body["officeId"].as_str(), body["zoneId"].as_str(), body["name"].as_str(), body["ownerUsername"].as_str())
    else {
        return bad("Office id, desk zone id, name, and owner are required.");
    };
    let Some(id) = id else { return StatusCode::NO_CONTENT.into_response() };
    let Some(rooms) = app.directory.offices(Some(id)).await else { return UNAVAILABLE.into_response() };
    let count = rooms.len();
    for room in rooms {
        let Some((map, geometry)) = ask(&room, Command::ZoneRead).await else { return UNAVAILABLE.into_response() };
        let change = map::ZoneUpdate { zone: zone.into(), name: name.into(), owner: (!owner.is_empty()).then(|| owner.into()) };
        let Ok(result) = tokio::task::spawn_blocking(move || change.prepare(map, geometry)).await else { return UNAVAILABLE.into_response() };
        if let Some(prepared) = result
            && ask(&room, |tx| Command::Zone(Box::new(prepared), tx)).await != Some(true)
        {
            return error(UNAVAILABLE, "Could not refresh office map.");
        }
    }
    if count > 0 {
        log(
            "info",
            "office.desk-zone.updated",
            json!({"officeId":id.to_string(),"zoneId":zone,"ownerUsername":(!owner.is_empty()).then_some(owner),"roomCount":count}),
        );
    }
    StatusCode::NO_CONTENT.into_response()
}
