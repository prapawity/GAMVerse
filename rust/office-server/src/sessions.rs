//! The room owns these records, including while a line is down. A new socket has a new
//! line id even when it reclaims the same avatar. Late inputs and closes cannot cross it.
use crate::{
    admission::Refusal,
    database::Account,
    line::{self, Line},
};
use office_server::world::Projection;
use serde_json::{Value, json};
use std::collections::BTreeMap;
use subtle::ConstantTimeEq;
use uuid::Uuid;

pub const GRACE_MS: u64 = 8_000;
pub const RETURN_WINDOW_MS: u64 = 20_000;
pub const ACCESS_LIMIT_MS: u64 = 60_000;
const ACTIVITY_REFRESH_INTERVAL_MS: u64 = 60_000;
const MAP_REQUEST_INTERVAL_MS: u64 = 1_000;
pub type Sessions = BTreeMap<String, Seat>;

pub struct Seat {
    pub user: String,
    pub hash: String,
    pub role: String,
    pub checked_ms: u64,
    pub line: Option<Line>,
    pub projection: Projection,
    pub dropped_ms: Option<u64>,
    pub away: bool,
    pub by_http: bool,
    tab: Option<String>,
    ticket: String,
    map_request_ms: Option<u64>,
    activity_refresh_ms: u64,
}

impl Seat {
    pub fn new(account: &Account, hash: String, options: &Value, now_ms: u64) -> Self {
        Self {
            user: account.username.clone(),
            role: account.role.clone().unwrap_or_default(),
            hash,
            checked_ms: now_ms,
            line: None,
            projection: Projection::default(),
            dropped_ms: None,
            away: false,
            by_http: options["mapByHttp"] == true,
            tab: options["tab"].as_str().map(str::to_owned),
            ticket: String::new(),
            map_request_ms: None,
            activity_refresh_ms: 0,
        }
    }

    pub fn bind(&mut self, room: &str, id: &str, line: Line) {
        if let Some(previous) = self.line.take() {
            previous.close(line::ABORT);
        }
        self.projection = Projection::default();
        self.away = false;
        self.dropped_ms = None;
        self.map_request_ms = None;
        self.ticket = Uuid::new_v4().to_string();
        line.send(&json!({"type":"joined","roomId":room,"sessionId":id,"ticket":self.ticket}));
        self.line = Some(line);
    }
    pub fn can_return(&self, hash: &str, ticket: &str, now_ms: u64) -> bool {
        !self.ticket.is_empty()
            && !self.line.as_ref().is_some_and(Line::consented)
            && bool::from(self.ticket.as_bytes().ct_eq(ticket.as_bytes()))
            && bool::from(self.hash.as_bytes().ct_eq(hash.as_bytes()))
            && self.dropped_ms.is_none_or(|at| now_ms.saturating_sub(at) < RETURN_WINDOW_MS)
            && now_ms.saturating_sub(self.checked_ms) < ACCESS_LIMIT_MS
    }
    pub fn refresh_activity(&mut self, now_ms: u64) -> bool {
        if now_ms.saturating_sub(self.activity_refresh_ms) < ACTIVITY_REFRESH_INTERVAL_MS {
            return false;
        }
        self.activity_refresh_ms = now_ms;
        true
    }

    pub fn request_map(&mut self, now_ms: u64) -> bool {
        if self.map_request_ms.is_some_and(|at| now_ms.saturating_sub(at) < MAP_REQUEST_INTERVAL_MS) {
            return false;
        }
        self.map_request_ms = Some(now_ms);
        true
    }
    pub fn disconnect(&mut self, now_ms: u64) {
        if self.line.take().is_some() {
            self.dropped_ms = Some(now_ms);
            self.projection = Projection::default();
        }
    }
}

pub fn place(seats: &Sessions, capacity: usize, user: &str, options: &Value) -> Result<Option<String>, Refusal> {
    let previous = seats.iter().find(|(_, s)| s.user == user);
    if options["comeback"] == true && previous.is_some_and(|(_, s)| s.tab.as_deref() != options["tab"].as_str()) {
        return Err(Refusal(409, "This office is open in another tab or on another device.".into()));
    }
    if seats.values().filter(|s| s.user != user && !s.away).count() >= capacity || (previous.is_none() && seats.len() >= capacity.saturating_mul(3)) {
        return Err(Refusal(423, format!("This office is full ({capacity} people).")));
    }
    Ok(previous.map(|(id, _)| id.clone()))
}

#[cfg(test)]
mod tests {
    use super::*;
    fn seat() -> Seat {
        Seat::new(&Account { username: "alice".into(), role: Some("user".into()), profile: Value::Null }, "cookie-hash".into(), &json!({"tab":"firsttab"}), 0)
    }
    #[test]
    fn cookie_binding_rotation_and_exact_boundary() {
        let mut seat = seat();
        let (first, _) = Line::pair();
        seat.bind("room", "a", first);
        let old = seat.ticket.clone();
        seat.disconnect(100);
        assert!(!seat.can_return("other", &old, 101));
        assert!(!seat.can_return("cookie-hash", "wrong", 101));
        assert!(!seat.can_return("cookie-hash", &old, 20_100));
        assert!(seat.can_return("cookie-hash", &old, 20_099));
        let (next, _) = Line::pair();
        seat.bind("room", "a", next);
        assert!(!seat.can_return("cookie-hash", &old, 20_099));
        assert!(seat.can_return("cookie-hash", &seat.ticket, 20_099));
        assert!(!seat.can_return("cookie-hash", &seat.ticket, 60_000));
    }
    #[test]
    fn takeover_ignores_own_seat_but_automatic_comeback_is_tab_bound() {
        let mut seats = Sessions::from([("a".into(), seat())]);
        assert_eq!(place(&seats, 1, "alice", &json!({"comeback":true,"tab":"other-tab"})).unwrap_err().0, 409);
        assert_eq!(place(&seats, 1, "bob", &Value::Null).unwrap_err().0, 423);
        for opts in [json!({"comeback":true,"tab":"firsttab"}), json!({"tab":"other-tab"})] {
            assert_eq!(place(&seats, 1, "alice", &opts), Ok(Some("a".into())));
        }
        if let Some(s) = seats.get_mut("a") {
            s.away = true;
        }
        assert_eq!(place(&seats, 1, "bob", &Value::Null), Ok(None));
    }
}
