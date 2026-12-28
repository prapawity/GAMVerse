//! A saved status and its optional, independently expiring custom message.
//! Keep expiry typed until the room drains the outgoing events.
use super::{World, notices::Broadcast};
use serde_json::Value;
use std::sync::Arc;

#[derive(Clone, Debug, PartialEq)]
pub struct Availability {
    pub status: String,
    pub custom: Option<CustomStatus>,
}
#[derive(Clone, Debug, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CustomStatus {
    pub text: String,
    pub emoji: String,
    pub expires_at_ms: Option<u64>,
}
impl Availability {
    pub fn update(&mut self, command: &Value, unix_ms: u64) {
        if let Some(status) = command["status"].as_str() {
            self.status = status.into();
        }
        if let Some(value) = command.get("customStatus") {
            self.custom = value.as_object().map(|_| CustomStatus {
                text: value["text"].as_str().unwrap_or_default().into(),
                emoji: value["emoji"].as_str().unwrap_or_default().into(),
                expires_at_ms: value["expiresAtMs"].as_f64().map(|v| v as u64),
            });
        }
        self.expire(unix_ms);
    }
    pub fn expire(&mut self, unix_ms: u64) {
        if self.custom.as_ref().and_then(|c| c.expires_at_ms).is_some_and(|at| at <= unix_ms) {
            self.custom = None;
        }
    }
}
impl World {
    pub fn current_availability(&self, id: &str) -> Option<Availability> {
        let p = &self.people.get(id)?.profile;
        let custom = (!p.custom_status_text.is_empty() || !p.custom_status_emoji.is_empty()).then(|| CustomStatus {
            text: p.custom_status_text.clone(),
            emoji: p.custom_status_emoji.clone(),
            expires_at_ms: (p.custom_status_expires_at_ms > 0.).then_some(p.custom_status_expires_at_ms as u64),
        });
        Some(Availability { status: p.status.clone(), custom })
    }
    pub fn apply_availability(&mut self, id: &str, mut profile: Availability, request: Option<String>, unix_ms: u64) {
        let Some(person) = self.people.get_mut(id) else { return };
        profile.expire(unix_ms);
        let p = Arc::make_mut(&mut person.profile);
        p.status.clone_from(&profile.status);
        let custom = profile.custom.as_ref();
        p.custom_status_text = custom.map(|c| c.text.clone()).unwrap_or_default();
        p.custom_status_emoji = custom.map(|c| c.emoji.clone()).unwrap_or_default();
        p.custom_status_expires_at_ms = custom.and_then(|c| c.expires_at_ms).unwrap_or_default() as f64;
        let cancel = p.status != "toilet";
        self.queue_broadcast(Broadcast::Availability { id: id.into(), profile, request });
        if cancel {
            self.cancel_restroom(id);
        }
    }
    pub fn expire_status(&mut self, unix_ms: u64) {
        let expired: Vec<_> = self
            .people
            .iter()
            .filter_map(|(id, p)| {
                let at = p.profile.custom_status_expires_at_ms;
                (at > 0. && at <= unix_ms as f64).then(|| (id.clone(), p.profile.status.clone()))
            })
            .collect();
        for (id, status) in expired {
            self.apply_availability(&id, Availability { status, custom: None }, None, unix_ms);
        }
    }
    #[cfg(test)]
    pub(super) fn sample_status(&mut self, id: &str, command: &Value, request: Option<&str>, unix_ms: u64) {
        let mut profile = self.current_availability(id).unwrap();
        profile.update(command, unix_ms);
        self.apply_availability(id, profile, request.map(Into::into), unix_ms);
    }
}
