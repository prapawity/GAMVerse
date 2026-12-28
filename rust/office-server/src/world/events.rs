//! Every v1 client event is listed here. Later events are validated by the codec and ignored.
//! They produce no side effects, replies or disconnections.
//! A deferred desk request receives an immediate journey refusal. The retired
//! rollingChair command is accepted but never changes the person's mount.

pub const CLIENT_EVENTS: &[(&str, &str)] = &[
    ("input", "done"),
    ("chat", "later"),
    ("reaction", "later"),
    ("hand-raise", "later"),
    ("dance", "later"),
    ("gesture", "later"),
    ("thing", "later"),
    ("jump", "done"),
    ("rollingChair", "done"),
    ("character", "later"),
    ("nickname", "later"),
    ("pet", "later"),
    ("weapon-equip", "later"),
    ("media-activity", "done"),
    ("user-status", "later"),
    ("spotlight", "later"),
    ("spotlight-sync", "later"),
    ("request-spatial-state", "done"),
    ("request-office-map", "done"),
    ("map-edit-lock", "later"),
    ("blaster-shot", "later"),
    ("vehicle", "done"),
    ("vehicle-interact", "done"),
    ("ghost-mode", "done"),
    ("wave", "later"),
    ("follow-player", "done"),
    ("follow-stop", "done"),
    ("follow-cancel", "done"),
    ("auto-move", "done"),
    ("auto-move-to-player", "done"),
    ("sit", "done"),
    ("auto-move-to-restroom", "done"),
    ("auto-move-cancel", "done"),
    ("stand", "done"),
    ("return-to-desk", "refused"),
    ("conversation-snapshot-request", "done"),
    ("public-conversations-request", "done"),
    ("approach-conversation", "done"),
    ("meet-create", "done"),
    ("meet-action", "done"),
    ("meet-sync", "done"),
    ("private-zone-access-request", "done"),
    ("private-zone-command", "done"),
    ("zone-lock", "done"),
    ("meeting-recording-control", "done"),
];

use super::{Notice, World, event};
use office_rules::zones::zone_at;
use serde_json::{Value, json};

impl World {
    pub fn event(&mut self, id: &str, name: &str, payload: &Value, now_ms: u64) -> Vec<Value> {
        // Node serves these from the live session. Private access, invitations,
        // approach and token grants still require a fresh membership check.
        if matches!(name, "media-activity" | "conversation-snapshot-request" | "public-conversations-request" | "meet-sync" | "meeting-recording-control") {
            return self.social_event(id, name, payload, now_ms, true);
        }
        self.navigation(id, name, payload);
        let Some(p) = self.people.get_mut(id) else {
            return vec![];
        };
        if name == "request-spatial-state" {
            let current = zone_at(p.position, &self.map.zones, None);
            return vec![Notice::Zone(current.map(|z| z.id.clone()), current.is_some_and(|z| self.locked(&z.id))).frame(&self.map)];
        }
        if matches!(name, "return-to-desk" | "stand" | "sit" | "rollingChair" | "vehicle" | "vehicle-interact") {
            return self.interaction(id, name, payload, now_ms);
        }
        match name {
            "input" if p.available() && crate::protocol::valid_event(name, payload, true) => {
                if p.manual_input(payload, now_ms) {
                    self.stop_travel(id, true);
                }
            }
            "jump" if payload == true && p.can_jump(now_ms) => {
                p.last_jump_ms = Some(now_ms);
                self.broadcast(event("player-jump", json!({"sessionId":id})));
            }
            "ghost-mode" => {
                let Some(enabled) = payload.get("enabled").and_then(Value::as_bool) else {
                    return vec![];
                };
                p.ghost = enabled;
                if enabled {
                    self.stop_travel(id, true);
                } else {
                    self.free_near(id);
                }
                self.broadcast(event("ghost-mode-status", json!({"sessionId":id,"enabled":enabled})));
            }
            "auto-move" | "auto-move-to-player" | "auto-move-to-restroom" | "auto-move-cancel" | "follow-player" | "follow-stop" | "follow-cancel" => {
                if crate::protocol::valid_event(name, payload, true) {
                    self.travel_event(id, name, payload, now_ms);
                } else if name.starts_with("auto-move") {
                    return vec![event("auto-move-status", json!({"status":"unreachable"}))];
                }
            }
            _ => {}
        }
        vec![]
    }
}
