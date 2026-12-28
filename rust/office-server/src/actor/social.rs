//! The room serializes membership reads with admissions and kicks. Movement
//! continues while a query is in flight. A line and its navigation generation
//! must still match when the response arrives.
use super::{Input, Pool, Room, Uuid, json, now_ms, oneshot};
use crate::{database::StoreResult, media::Grant};
use std::collections::{BTreeMap, VecDeque};
const MAX_PENDING: usize = 256;
const MAX_BATCH: usize = 16;
const SERVICE_ERROR: &str = "Room access service is unavailable. Try again.";
const DESK_MISSING: &str = "This desk is unavailable.";
pub(super) type Owners = BTreeMap<String, String>;

pub(super) async fn owners(pool: &Pool, id: Uuid) -> StoreResult<Owners> {
    let db = pool.get().await?;
    let mut result = Owners::new();
    for row in db.query("SELECT zone_id,owner_username FROM app_office_desks WHERE office_id=$1 AND retired_at IS NULL ORDER BY id", &[&id]).await? {
        result.insert(row.try_get(0)?, row.try_get::<_, Option<String>>(1)?.unwrap_or_default());
    }
    Ok(result)
}

pub(crate) type GrantResult = Result<Option<Grant>, ()>;
pub(super) enum Social {
    Grant { hash: String, require_admin: bool, reply: oneshot::Sender<GrantResult> },
    Meet,
    Events(Vec<Action>),
}
pub(super) struct Action {
    input: Input,
    fence: u64,
    intent: u64,
    deadline_ms: u64,
}
#[derive(Default)]
pub(super) struct Queue(VecDeque<Action>);
impl Queue {
    pub fn expire(&mut self, room: &mut Room, now: u64) {
        let mut expired = false;
        while self.0.front().is_some_and(|a| a.deadline_ms <= now) {
            if let Some(action) = self.0.pop_front() {
                action.apply(room, false, None, now);
                expired = true;
            }
        }
        if expired {
            room.broadcast();
        }
    }
    pub fn is_empty(&self) -> bool {
        self.0.is_empty()
    }
    pub fn batch(&mut self) -> Social {
        Social::Events(self.0.drain(..self.0.len().min(MAX_BATCH)).collect())
    }
    pub fn receive(&mut self, room: &mut Room, input: Input, now: u64) {
        let name = input.frame["event"].as_str().unwrap_or_default();
        if !matches!(name, "approach-conversation" | "meet-create" | "meet-action" | "private-zone-access-request" | "private-zone-command" | "zone-lock") {
            room.input(input, now);
            return;
        }
        if name == "approach-conversation" && room.editor.as_ref().is_some_and(|(id, _)| *id == input.session) {
            return;
        }
        let intent = room.world.intent_revision(&input.session);
        let zone = input.frame["payload"]["zoneId"].as_str().unwrap_or_default();
        let fence = room.world.fence_generation(zone);
        let action = Action { fence, input, intent, deadline_ms: now.saturating_add(super::QUERY_TIMEOUT.as_millis() as u64) };
        if room.world.fence_active(action.input.frame["payload"]["zoneId"].as_str().unwrap_or_default()) || self.0.len() >= MAX_PENDING {
            action.apply(room, false, None, now);
            room.broadcast();
        } else {
            self.0.push_back(action);
        }
    }
}
impl Social {
    pub fn finish(self, room: &mut Room, authorized: bool, owners: Option<&Owners>) {
        let now = now_ms();
        if let Some(owners) = owners {
            room.world.private_owners(owners, now);
        } else {
            room.world.private_reconcile(now);
        }
        room.world.refresh_voice(now);
        match self {
            Self::Grant { hash, require_admin, reply } => {
                let grant = room
                    .seats
                    .iter()
                    .find(|(_, s)| {
                        authorized
                            && s.hash == hash
                            && (!require_admin || matches!(s.role.as_str(), "admin" | "owner" | "maintainer"))
                            && s.line.as_ref().is_some_and(|l| !l.gone() && !l.consented())
                    })
                    .and_then(|(id, _)| room.world.voice_grant(id))
                    .filter(|g| g.kind != "private" || owners.is_some_and(|o| o.contains_key(&g.target_id)));
                let _ = reply.send(if authorized { Ok(grant) } else { Err(()) });
            }
            Self::Meet => {
                room.world.meet_checked(authorized, now);
                room.world.refresh_voice(now);
            }
            Self::Events(actions) => {
                for action in actions {
                    action.apply(room, authorized, owners, now);
                }
            }
        }
        room.broadcast();
    }
}
impl Action {
    fn apply(self, room: &mut Room, authorized: bool, owners: Option<&Owners>, now: u64) {
        let authorized = authorized && now < self.deadline_ms;
        let Input { session: id, line_id, frame } = self.input;
        let Some(line) = room.seats.get(&id).and_then(|s| s.line.as_ref()).filter(|l| l.id == line_id && !l.gone() && !l.consented()) else { return };
        let Some(name) = frame["event"].as_str() else { return };
        let payload = &frame["payload"];
        let private = matches!(name, "private-zone-command" | "private-zone-access-request" | "zone-lock");
        let zone = payload["zoneId"].as_str().unwrap_or_default();
        if private && (room.world.fence_active(zone) || room.world.fence_generation(zone) != self.fence) {
            let request = payload["requestId"].as_str().map(str::to_owned).unwrap_or_else(|| Uuid::new_v4().to_string());
            line.send(&json!({"type":"event","event":"private-zone-result","payload":{"requestId":request,"ok":false,"error":"Room access is unavailable. Refresh and try again."}}));
            return;
        }
        if private && (!authorized || room.world.is_desk(zone) && !owners.is_some_and(|map| map.contains_key(zone))) {
            let error = if authorized { DESK_MISSING } else { SERVICE_ERROR };
            let request = payload["requestId"].as_str().map(str::to_string).unwrap_or_else(|| Uuid::new_v4().to_string());
            line.send(&json!({"type":"event","event":"private-zone-result","payload":{"requestId":request,"ok":false,"error":error}}));
            return;
        }
        let stale = self.intent != room.world.intent_revision(&id);
        if matches!(name, "meet-create" | "meet-action") && (!authorized || stale) {
            let error = if authorized { "This invitation changed. Please look at it again." } else { "This did not work. Please try again." };
            line.send(&json!({"type":"event","event":"meet-error","payload":{"requestId":payload["requestId"],"error":error}}));
            return;
        }
        for reply in room.world.social_event(&id, name, payload, now, authorized && !(stale && name == "approach-conversation")) {
            line.send(&reply);
        }
        if private || matches!(name, "meet-action" | "meet-create") {
            room.world.refresh_voice(now);
            room.broadcast();
        }
    }
}

#[cfg(test)]
mod tests;
