//! Office-wide consent, publisher epochs and tracked media identities.
use super::{Notice, World, event, proximity::new_key, voice::VoiceJob};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::{collections::BTreeMap, sync::Arc};
use uuid::Uuid;
const REQUEST_TTL_MS: u64 = 30_000;
#[derive(Clone, PartialEq)]
pub(super) struct SpotlightImage {
    pub epoch: String,
    pub usernames: Vec<String>,
}
impl SpotlightImage {
    pub(super) fn frame(&self) -> Value {
        event("spotlight-state", json!({"epoch":self.epoch,"usernames":self.usernames}))
    }
}
pub(super) struct Spotlight {
    pub image: Arc<SpotlightImage>,
    requests: BTreeMap<String, Request>,
    request_serial: u64,
}
impl Default for Spotlight {
    fn default() -> Self {
        Self { image: Arc::new(SpotlightImage { epoch: new_key(), usernames: vec![] }), requests: BTreeMap::new(), request_serial: 0 }
    }
}
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Request {
    pub id: String,
    pub from_username: String,
    pub target_username: String,
    pub expires_at_ms: u64,
    #[serde(skip)]
    serial: u64,
}
#[derive(Clone, Deserialize)]
#[serde(tag = "action", rename_all = "lowercase")]
pub enum Command {
    Request {
        #[serde(rename = "targetUsername")]
        target: String,
    },
    Respond {
        #[serde(rename = "requestId")]
        request: String,
        accept: bool,
    },
    Cancel {
        #[serde(rename = "requestId")]
        request: String,
    },
    Stop {
        #[serde(rename = "targetUsername")]
        target: String,
    },
}
#[derive(Clone)]
pub struct Check {
    pub users: Vec<String>,
    epoch: String,
    sender: String,
    command: Command,
    request: Option<Request>,
}
pub(super) enum SpotlightNotice {
    Requests { incoming: Vec<Request>, outgoing: Vec<Request> },
}
impl SpotlightNotice {
    pub fn frame(self) -> Value {
        match self {
            Self::Requests { incoming, outgoing } => event("spotlight-requests", json!({"incoming":incoming,"outgoing":outgoing})),
        }
    }
}
impl World {
    pub fn spotlight_prepare(&self, id: &str, payload: &Value) -> Option<Check> {
        if !crate::protocol::valid_event("spotlight", payload, true) {
            return None;
        }
        let command: Command = serde_json::from_value(payload.clone()).ok()?;
        let sender = self.target(id)?.profile.username.clone();
        let request = match &command {
            Command::Respond { request, .. } | Command::Cancel { request } => self.spotlight.requests.get(request).cloned(),
            _ => None,
        };
        let other = match &command {
            Command::Request { target } | Command::Stop { target } => target.clone(),
            _ => request.as_ref().map(|r| r.from_username.clone()).unwrap_or_default(),
        };
        Some(Check { users: vec![sender.clone(), other], epoch: self.spotlight.image.epoch.clone(), sender, command, request })
    }
    pub fn spotlight_stop_pending(&self, check: &Check) -> Option<usize> {
        matches!(check.command, Command::Stop { .. }).then_some(self.talk.epochs.jobs.len())
    }
    pub fn spotlight_stop_reply(&mut self, id: &str, line: uuid::Uuid, index: usize) {
        if let Some(VoiceJob::SpotlightRemove { reply, .. }) = self.talk.epochs.jobs.get_mut(index) {
            *reply = Some((id.into(), line));
        }
    }
    pub fn spotlight_apply(&mut self, id: &str, check: Check, roles: &BTreeMap<String, String>, now: u64) -> bool {
        let sender_role = roles.get(&check.sender).map(String::as_str);
        let admin = matches!(sender_role, Some("owner" | "admin"));
        if self.target(id).is_none_or(|p| p.profile.username != check.sender) || check.epoch != self.spotlight.image.epoch {
            return false;
        }
        match check.command {
            Command::Request { target } => {
                if !admin
                    || !roles.contains_key(&target)
                    || self.spotlight.image.usernames.contains(&target)
                    || self.spotlight.requests.values().any(|r| r.target_username == target)
                {
                    return false;
                }
                self.spotlight.request_serial = self.spotlight.request_serial.wrapping_add(1);
                let request = Request {
                    serial: self.spotlight.request_serial,
                    id: Uuid::new_v4().to_string(),
                    from_username: check.sender,
                    target_username: target,
                    expires_at_ms: now.saturating_add(REQUEST_TTL_MS),
                };
                self.spotlight.requests.insert(request.id.clone(), request.clone());
                self.spotlight_publish_request(&request);
            }
            Command::Respond { request, accept } => {
                let Some(old) = check.request else { return false };
                if old.target_username != check.sender
                    || old.expires_at_ms <= now
                    || !roles.contains_key(&check.sender)
                    || !matches!(roles.get(&old.from_username).map(String::as_str), Some("owner" | "admin"))
                    || self.spotlight.requests.get(&request) != Some(&old)
                {
                    return false;
                }
                self.spotlight_finish_request(&request);
                if accept && !self.spotlight.image.usernames.contains(&check.sender) {
                    Arc::make_mut(&mut self.spotlight.image).usernames.push(check.sender);
                    self.spotlight_changed();
                }
            }
            Command::Cancel { request } => {
                if !admin || self.spotlight.requests.get(&request).is_none_or(|r| r.from_username != check.sender) {
                    return false;
                }
                self.spotlight_finish_request(&request);
            }
            Command::Stop { target } => {
                if (target != check.sender && !admin) || !roles.contains_key(&target) {
                    return false;
                }
                self.spotlight_depart_user(&target, "security");
            }
        }
        true
    }
    fn spotlight_changed(&mut self) {
        self.queue_broadcast(super::notices::Broadcast::Spotlight(self.spotlight.image.clone()));
    }
    pub fn spotlight_state(&self) -> Value {
        self.spotlight.image.frame()
    }
    pub fn spotlight_sync(&self, id: &str) -> Option<Value> {
        let user = &self.people.get(id)?.profile.username;
        Some(self.spotlight_requests(user).frame())
    }
    fn spotlight_requests(&self, user: &str) -> SpotlightNotice {
        let mut incoming: Vec<_> = self.spotlight.requests.values().filter(|r| r.target_username == user).cloned().collect();
        let mut outgoing: Vec<_> = self.spotlight.requests.values().filter(|r| r.from_username == user).cloned().collect();
        incoming.sort_by_key(|r| r.serial);
        outgoing.sort_by_key(|r| r.serial);
        SpotlightNotice::Requests { incoming, outgoing }
    }
    fn spotlight_publish_request(&mut self, request: &Request) {
        let notices: Vec<_> = self
            .people
            .iter()
            .filter(|(_, p)| p.profile.username == request.from_username || p.profile.username == request.target_username)
            .map(|(id, p)| (id.clone(), self.spotlight_requests(&p.profile.username)))
            .collect();
        self.directed.extend(notices.into_iter().map(|(id, n)| (id, Notice::Spotlight(n))));
    }
    fn spotlight_finish_request(&mut self, id: &str) {
        if let Some(request) = self.spotlight.requests.remove(id) {
            self.spotlight_publish_request(&request);
        }
    }
    pub fn spotlight_tick(&mut self, now: u64) {
        let expired: Vec<_> = self.spotlight.requests.values().filter(|r| r.expires_at_ms <= now).map(|r| r.id.clone()).collect();
        for id in expired {
            self.spotlight_finish_request(&id);
        }
    }
    pub(super) fn close_spotlight(&mut self) {
        let room = self.spotlight_room();
        self.spotlight.requests.clear();
        let identities = std::mem::take(&mut self.talk.epochs.listening).into_values().collect::<Vec<_>>();
        self.spotlight.image = Arc::new(SpotlightImage { epoch: new_key(), usernames: vec![] });
        if !identities.is_empty() {
            self.talk.epochs.jobs.push(VoiceJob::SpotlightRemove { room, identities, reply: None });
        }
    }
    pub fn spotlight_depart(&mut self, id: &str, reason: &str) {
        if let Some(user) = self.people.get(id).map(|p| p.profile.username.clone()) {
            self.spotlight_depart_user(&user, reason);
        }
    }
    fn spotlight_depart_user(&mut self, user: &str, reason: &str) {
        let requests: Vec<_> =
            self.spotlight.requests.values().filter(|r| r.from_username == user || r.target_username == user).map(|r| r.id.clone()).collect();
        for id in requests {
            self.spotlight_finish_request(&id);
        }
        let publisher = self.spotlight.image.usernames.iter().any(|u| u == user);
        if reason != "drop" {
            Arc::make_mut(&mut self.spotlight.image).usernames.retain(|u| u != user);
        }
        let room = self.spotlight_room();
        let identities: Vec<String> = if reason == "security" || (publisher && reason != "drop") {
            Arc::make_mut(&mut self.spotlight.image).epoch = new_key();
            let identities = std::mem::take(&mut self.talk.epochs.listening).into_values().collect();
            self.spotlight_changed();
            identities
        } else {
            let sessions: Vec<_> = self.people.iter().filter(|(_, p)| p.profile.username == user).map(|(id, _)| id.clone()).collect();
            sessions.into_iter().filter_map(|id| self.talk.epochs.listening.remove(&id)).collect()
        };
        if !identities.is_empty() {
            self.talk.epochs.jobs.push(VoiceJob::SpotlightRemove { room, identities, reply: None });
        }
    }
    pub fn spotlight_grant(&mut self, id: &str, publish: bool) -> Option<(String, String, String)> {
        self.spotlight_token_context(id, publish, true)
    }
    pub fn spotlight_token_context(&mut self, id: &str, publish: bool, track: bool) -> Option<(String, String, String)> {
        let username = self.people.get(id)?.profile.username.clone();
        if publish && !self.spotlight.image.usernames.contains(&username) {
            return None;
        }
        let identity = self.talk.listeners.get(id)?.identity.clone();
        if track {
            self.talk.epochs.listening.insert(id.into(), identity.clone());
        } else if self.talk.epochs.listening.get(id) != Some(&identity) {
            return None;
        }
        Some((username, identity, self.spotlight.image.epoch.clone()))
    }
}
#[cfg(test)]
mod tests;
