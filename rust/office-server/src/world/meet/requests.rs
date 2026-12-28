use serde::Serialize;
use std::collections::{BTreeMap, BTreeSet};

const OFFER_TTL_MS: u64 = 30_000;
const CREATE_INTERVAL_MS: u64 = 1_000;
const MAX_INCOMING: usize = 4;
const MAX_TERMINAL: usize = 256;
#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub(in crate::world) struct Party {
    pub username: String,
    pub session_id: String,
    pub display_name: String,
}
impl Party {
    pub fn name(&self) -> &str {
        if self.display_name.is_empty() { &self.username } else { &self.display_name }
    }
}
#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub(in crate::world) struct Offer {
    pub id: String,
    pub office_id: String,
    pub room_incarnation_id: String,
    pub kind: &'static str,
    pub from: Party,
    pub to: Party,
    pub expires_at_ms: u64,
    pub state: &'static str,
    pub revision: u64,
}
impl Offer {
    pub fn includes(&self, id: &str) -> bool {
        self.from.session_id == id || self.to.session_id == id
    }
}
pub(super) struct Requests {
    pub revision: u64,
    offers: Vec<Offer>,
    replay: BTreeMap<(String, String), String>,
    last_create: BTreeMap<String, u64>,
}
impl Default for Requests {
    fn default() -> Self {
        Self { revision: 1, offers: vec![], replay: BTreeMap::new(), last_create: BTreeMap::new() }
    }
}
impl Requests {
    pub fn replay(&self, id: &str, req: &str) -> bool {
        self.replay.get(&(id.into(), req.into())).is_some_and(|key| self.get(key).is_some())
    }
    pub fn get(&self, key: &str) -> Option<&Offer> {
        self.offers.iter().find(|o| o.id == key)
    }
    pub fn visible(&self, id: &str) -> Vec<Offer> {
        self.offers.iter().filter(|o| o.includes(id)).cloned().collect()
    }
    #[allow(clippy::too_many_arguments)]
    pub fn create(
        &mut self,
        req: &str,
        kind: &str,
        from: Party,
        to: Party,
        unix_ms: u64,
        now: u64,
        office: &str,
        incarnation: &str,
    ) -> Result<Offer, &'static str> {
        if self.last_create.get(&from.session_id).is_some_and(|at| now.saturating_sub(*at) < CREATE_INTERVAL_MS) {
            return Err("Wait a moment before sending another invitation.");
        }
        if self.offers.iter().any(|o| o.state == "pending" && o.from.session_id == from.session_id) {
            return Err("A meet request is already pending.");
        }
        if self.offers.iter().filter(|o| o.state == "pending" && o.to.session_id == to.session_id).count() >= MAX_INCOMING {
            return Err("This person has too many pending invitations.");
        }
        self.last_create.insert(from.session_id.clone(), now);
        let offer = Offer {
            id: uuid::Uuid::new_v4().to_string(),
            office_id: office.into(),
            room_incarnation_id: incarnation.into(),
            kind: if kind == "meet" { "meet" } else { "join-me" },
            from,
            to,
            expires_at_ms: unix_ms.saturating_add(OFFER_TTL_MS),
            state: "pending",
            revision: 1,
        };
        self.replay.insert((offer.from.session_id.clone(), req.into()), offer.id.clone());
        self.offers.push(offer.clone());
        self.revision += 1;
        Ok(offer)
    }
    pub fn action(&self, id: &str, key: &str, action: &str, revision: u64) -> Result<Offer, &'static str> {
        let offer = self.get(key).ok_or("gone")?;
        let party = if action == "cancel" { &offer.from.session_id } else { &offer.to.session_id };
        if party != id {
            return Err("not-yours");
        }
        let state = match action {
            "accept" => "accepted",
            "decline" => "declined",
            _ => "cancelled",
        };
        if offer.state != "pending" {
            if offer.state != state {
                return Err("gone");
            }
        } else if revision != offer.revision {
            return Err("changed");
        }
        Ok(offer.clone())
    }
    pub fn finish(&mut self, key: &str, state: &'static str) {
        if let Some(offer) = self.offers.iter_mut().find(|o| o.id == key && o.state == "pending") {
            offer.state = state;
            offer.revision += 1;
            self.revision += 1;
        }
        let mut excess = self.offers.iter().filter(|o| o.state != "pending").count().saturating_sub(MAX_TERMINAL);
        self.offers.retain(|o| {
            if excess > 0 && o.state != "pending" {
                excess -= 1;
                false
            } else {
                true
            }
        });
        self.replay.retain(|_, key| self.offers.iter().any(|o| &o.id == key));
    }
    pub fn expire(&mut self, now: u64) -> Vec<Offer> {
        let keys: Vec<_> = self.offers.iter().filter(|o| o.state == "pending" && o.expires_at_ms <= now).map(|o| o.id.clone()).collect();
        for key in &keys {
            self.finish(key, "expired");
        }
        keys.iter().filter_map(|key| self.get(key).cloned()).collect()
    }
    pub fn pending_parties(&self) -> BTreeSet<String> {
        self.offers.iter().filter(|o| o.state == "pending").flat_map(|o| [o.from.session_id.clone(), o.to.session_id.clone()]).collect()
    }
    pub fn remove_session(&mut self, id: &str) -> Vec<Offer> {
        let keys: Vec<_> = self.offers.iter().filter(|o| o.state == "pending" && o.includes(id)).map(|o| o.id.clone()).collect();
        for key in &keys {
            self.finish(key, "unavailable");
        }
        self.last_create.remove(id);
        keys.iter().filter_map(|key| self.get(key).cloned()).collect()
    }
}
