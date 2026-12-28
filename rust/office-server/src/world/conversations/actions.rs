use super::*;
use crate::world::{journeys::Aim, notices::JourneyStatus};
use office_rules::Position;
const ACTION_INTERVAL_MS: u64 = 1000;
const UNAVAILABLE: &str = "This conversation is no longer available to approach.";
const BUSY: &str = "Wait a moment before approaching another conversation.";
const FAILED: &str = "A walking route to this conversation is unavailable.";

impl World {
    pub fn intent_revision(&self, id: &str) -> u64 {
        self.talk.listeners.get(id).map_or(0, |l| l.intent)
    }
    pub(in crate::world) fn navigation(&mut self, id: &str, name: &str, payload: &Value) {
        let moves = (name == "input" && (payload["x"].as_f64().unwrap_or_default() != 0. || payload["z"].as_f64().unwrap_or_default() != 0.))
            || matches!(
                name,
                "auto-move"
                    | "auto-move-to-player"
                    | "auto-move-to-restroom"
                    | "auto-move-cancel"
                    | "return-to-desk"
                    | "follow-player"
                    | "sit"
                    | "vehicle-interact"
                    | "approach-conversation"
            );
        if moves && let Some(l) = self.talk.listeners.get_mut(id) {
            l.intent += 1;
            self.meet_intent(id);
        }
    }
    pub fn social_event(&mut self, id: &str, name: &str, payload: &Value, now: u64, authorized: bool) -> Vec<Value> {
        if self.target(id).is_none() || !crate::protocol::valid_event(name, payload, true) {
            return vec![];
        }
        match name {
            "private-zone-access-request" | "private-zone-command" | "zone-lock" => self.private_event(id, name, payload, now, authorized),
            "meet-create" | "meet-sync" | "meet-action" | "meeting-recording-control" => self.meet_event(id, name, payload, now, authorized),
            "media-activity" if authorized => {
                if let Some(p) = self.people.get_mut(id) {
                    p.media = ["microphone", "camera", "screenShare"].map(|k| payload[k] == true);
                }
            }
            "approach-conversation" => return self.approach(id, payload, now, authorized),
            "conversation-snapshot-request" => {
                let t = &self.talk;
                if authorized && let Some((group, m)) = t.groups.iter().find_map(|g| g.members.iter().find(|m| m.session_id == id).map(|m| (g, m))) {
                    return vec![t.snapshot(Some(group), m.lease.as_deref())];
                }
                return vec![t.snapshot(None, None)];
            }
            "public-conversations-request" => {
                if self.people.get(id).is_some_and(|p| p.editing) {
                    return vec![];
                }
                let Some(l) = self.talk.listeners.get_mut(id) else { return vec![] };
                if now >= l.next_read {
                    l.next_read = now.saturating_add(ACTION_INTERVAL_MS);
                    let mut reply = self.talk.public();
                    if !authorized {
                        reply["payload"]["conversations"] = json!([]);
                    }
                    return vec![reply];
                }
            }
            _ => {}
        }
        vec![]
    }
    fn approach(&mut self, id: &str, payload: &Value, now: u64, authorized: bool) -> Vec<Value> {
        let Some(request) = payload["requestId"].as_str() else { return vec![] };
        let failed = |message| {
            vec![
                event("auto-move-status", json!({"requestId":request,"status":"unreachable","message":message})),
                TalkNotice::Approach { request: request.into(), failure: Some(message) }.frame(),
            ]
        };
        if self.people.get(id).is_some_and(|p| p.editing) {
            return failed(UNAVAILABLE);
        }
        let Some(l) = self.talk.listeners.get_mut(id) else { return failed(UNAVAILABLE) };
        if now < l.next_approach {
            return failed(BUSY);
        }
        l.next_approach = now.saturating_add(ACTION_INTERVAL_MS);
        self.navigation(id, "approach-conversation", payload);
        let Some(group) =
            self.talk.groups.iter().find(|g| payload["conversationId"] == g.id && g.kind != "private" && !self.locked(&g.media_target.id) && authorized)
        else {
            return failed(UNAVAILABLE);
        };
        let Some(first) = group.members.first().and_then(|m| self.people.get(&m.session_id)) else { return failed(UNAVAILABLE) };
        let at = Position { x: first.position.x, z: first.position.z };
        let zone = (group.kind == "meeting").then(|| group.media_target.id.clone());
        self.stop_travel(id, false);
        if let Some(l) = self.talk.listeners.get_mut(id) {
            l.approaching = Some(request.into());
        }
        if let Some(zone) = zone {
            self.begin_room_journey(id, &zone, Some(request.into()), now);
        } else {
            self.begin_journey(id, Aim::Place { at, double: false }, Some(request.into()), now);
        }
        vec![]
    }
    pub(in crate::world) fn approach_outcome(&mut self, id: &str, request: Option<&str>, status: &JourneyStatus) {
        let Some(l) = self.talk.listeners.get_mut(id) else { return };
        if l.approaching.as_deref() != request {
            return;
        }
        let Some(request) = l.approaching.take() else { return };
        let failure = (!matches!(status, JourneyStatus::Started(..) | JourneyStatus::Arrived(_))).then_some(FAILED);
        self.directed.push((id.into(), Notice::Talk(TalkNotice::Approach { request, failure })));
    }
}
