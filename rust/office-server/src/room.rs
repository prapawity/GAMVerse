use axum::body::Bytes;
use office_server::world::World;
mod access;
mod delivery;
mod report;
mod tick;
use serde_json::{Value, json};
use std::sync::Arc;
use tokio::sync::mpsc;
use uuid::Uuid;

use crate::{
    admission::{Refusal, SIGN_IN},
    database::{Account, Accounts, Activity},
    line::{self, End, Line},
    log,
    map::PublicMap,
    sessions::{self, ACCESS_LIMIT_MS, GRACE_MS, RETURN_WINDOW_MS, Seat, Sessions},
};

pub struct Opening {
    pub username: Option<String>,
    pub hash: String,
    pub frame: Value,
    pub line: Line,
}

pub struct Input {
    pub session: String,
    pub line_id: Uuid,
    pub frame: Value,
}

pub struct Room {
    pub last_tick: Option<std::time::Instant>,
    pub editor: Option<(String, String)>,
    pub office: Uuid,
    pub id: String,
    pub seats: Sessions,
    pub world: World,
    pub map: PublicMap,
    pub capacity: usize,
    pub epoch_ms: u64,
    pub activity: mpsc::Sender<Activity>,
}

impl Room {
    // A timed-out access read never advances checked_ms or grants a new role.
    pub fn return_unchecked(&mut self, opening: Opening, now_ms: u64) -> Result<String, Refusal> {
        self.verify_ticket(&opening, now_ms)?;
        // A locked conversation requires a verified return, even during the grace period.
        if !self.world.locked_ids().is_empty() {
            return Err(Refusal::unavailable());
        }
        let id = opening.frame["sessionId"].as_str().ok_or_else(Refusal::expired)?;
        let seat = self.seats.get(id).ok_or_else(Refusal::expired)?;
        let known = Account { username: seat.user.clone(), role: Some(seat.role.clone()), profile: json!({"role":seat.role}) };
        self.enter(opening, Some(known), seat.checked_ms, now_ms)
    }

    pub fn verify_ticket(&self, opening: &Opening, now_ms: u64) -> Result<(), Refusal> {
        let frame = &opening.frame;
        if frame["roomId"] == self.id
            && let Some(seat) = frame["sessionId"].as_str().and_then(|id| self.seats.get(id))
            && let Some(ticket) = frame["ticket"].as_str()
            && seat.can_return(&opening.hash, ticket, now_ms)
        {
            return Ok(());
        }
        Err(Refusal::expired())
    }

    pub fn enter(&mut self, opening: Opening, account: Option<Account>, checked_ms: u64, now_ms: u64) -> Result<String, Refusal> {
        if opening.line.gone() {
            return Err(Refusal::unavailable());
        }
        let returning = opening.frame["type"] == "return";
        let id = if returning {
            self.verify_ticket(&opening, now_ms)?;
            let id = opening.frame["sessionId"].as_str().ok_or_else(Refusal::expired)?.to_owned();
            let seat = self.seats.get_mut(&id).ok_or_else(Refusal::expired)?;
            let Some(account) = account.filter(|a| a.username == seat.user) else {
                self.remove(&id, line::SIGNED_OUT);
                return Err(Refusal::expired());
            };
            let Some(role) = account.role else {
                self.remove(&id, line::REVOKED);
                return Err(Refusal::expired());
            };
            if !self.world.restore(&id, &account.profile) {
                return Err(Refusal::unavailable());
            }
            seat.role = role;
            seat.checked_ms = checked_ms;
            id
        } else {
            let account = account.ok_or_else(|| Refusal(401, SIGN_IN.into()))?;
            account.require_member()?;
            let options = &opening.frame["options"];
            let previous = sessions::place(&self.seats, self.capacity, &account.username, options)?;
            let id = Uuid::new_v4().to_string();
            if !self.world.join(&id, previous.as_deref(), &account.profile, options, now_ms) {
                return Err(Refusal(423, "There is no free place to stand in this office.".into()));
            }
            if let Some(old) = previous {
                self.remove(&old, line::REPLACED);
                log(
                    "info",
                    "office.session.replaced",
                    json!({"roomId":self.id,"officeId":self.office.to_string(),
                    "username":account.username,"replacedSessionId":old,"replacementSessionId":id}),
                );
            }
            let seat = Seat::new(&account, opening.hash, options, checked_ms);
            self.record(&seat.user, "office.join");
            self.seats.insert(id.clone(), seat);
            id
        };
        self.bind(&id, opening.line, returning, now_ms)?;
        if let Some(seat) = self.seats.get(&id) {
            log("info", if returning { "office.client.reconnected" } else { "office.client.joined" }, self.session_fields(&id, &seat.user, None));
        }
        Ok(id)
    }

    pub fn kick(&mut self, user: &str) -> usize {
        let Some((id, seat)) = self.seats.iter().find(|(_, s)| s.user == user) else { return 0 };
        let count = usize::from(seat.line.is_some());
        self.remove(&id.clone(), line::SIGNED_OUT);
        count
    }

    fn detach(&mut self, id: &str, end: End) -> Option<String> {
        let seat = self.seats.remove(id)?;
        if let Some(line) = &seat.line {
            line.close(end);
        }
        let departure = match end {
            line::SIGNED_OUT | line::REVOKED | line::DELETED | line::UNCHECKED => "security",
            line::REPLACED => "replace",
            _ => "leave",
        };
        self.world.spotlight_depart(id, departure);
        self.world.remove(id);
        crate::actor::desks::release_invalid(self);
        log("info", "office.client.left", self.session_fields(id, &seat.user, Some(end.0)));
        Some(seat.user)
    }

    pub(crate) fn remove(&mut self, id: &str, end: End) {
        if let Some(user) = self.detach(id, end) {
            self.record(&user, "office.leave");
        }
    }

    pub async fn close(&mut self, end: End) {
        // Close every line before waiting for queue capacity. There are no
        // more ticks to stall, and a room can have more seats than queue slots.
        let ids: Vec<_> = self.seats.keys().cloned().collect();
        let users: Vec<_> = ids.iter().filter_map(|id| self.detach(id, end)).collect();
        for user in users {
            if self.activity.send((user, "office.leave", None)).await.is_err() {
                log("error", "office.activity.failed", json!({"officeId":self.office.to_string()}));
            }
        }
    }

    fn record(&self, user: &str, kind: &'static str) {
        self.record_location(user, kind, None);
    }

    fn record_location(&self, user: &str, kind: &'static str, location: Option<Arc<str>>) {
        if self.activity.try_send((user.to_owned(), kind, location)).is_err() {
            log("error", "office.activity.failed", json!({"officeId":self.office.to_string()}));
        }
    }
}
