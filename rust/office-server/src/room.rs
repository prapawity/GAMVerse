use axum::body::Bytes;
use office_server::{protocol::encode_server, world::World};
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
                    "replacedSessionId":old,"replacementSessionId":id}),
                );
            }
            let seat = Seat::new(&account, opening.hash, options, checked_ms);
            self.record(&seat.user, "office.join");
            self.seats.insert(id.clone(), seat);
            id
        };
        let seat = self.seats.get_mut(&id).ok_or_else(Refusal::unavailable)?;
        seat.bind(&self.id, &id, opening.line);
        let line = seat.line.as_ref().ok_or_else(Refusal::unavailable)?;
        let Ok(Some(full)) = seat.projection.frame(&mut self.world.capture(), &id) else {
            line.close((4002, ""));
            return Err(Refusal::unavailable());
        };
        line.bytes(full.into());
        if !returning {
            line.bytes(if seat.by_http { self.map.revision.clone() } else { self.map.event.clone() });
            line.send(&json!({"type":"event","event":"map-edit-lock","payload":{"editorUsername":null}}));
            line.send(&json!({"type":"event","event":"ghost-mode-status","payload":{"sessionId":id,"enabled":false}}));
            line.bytes(self.map.app_version.clone());
        }
        self.broadcast();
        self.report(if returning { "office.client.reconnected" } else { "office.client.joined" }, &id, None);
        Ok(id)
    }

    fn broadcast(&mut self) {
        for (user, kind, vehicle) in self.world.take_vehicle_activity() {
            self.record_location(&user, kind, Some(vehicle));
        }
        for (id, frame) in self.world.take_directed() {
            if let Some(line) = self.seats.get(&id).and_then(|s| s.line.as_ref()) {
                line.send(&frame);
            }
        }
        for frame in self.world.take_broadcasts() {
            if let Some(data) = encode_server(&frame) {
                let bytes = Bytes::from(data);
                for line in self.seats.values().filter_map(|s| s.line.as_ref()) {
                    line.bytes(bytes.clone());
                }
            } else {
                log("error", "office.frame.invalid", json!({}));
            }
        }
    }

    pub fn input(&mut self, input: Input, now_ms: u64) {
        let Input { session: id, line_id, frame } = input;
        let Some(seat) = self.seats.get_mut(&id) else { return };
        if !seat.line.as_ref().is_some_and(|line| line.id == line_id && !line.gone()) {
            return;
        }
        let Some(event) = frame["event"].as_str() else { return };
        let refresh = (event == "input" && seat.refresh_activity(now_ms)).then(|| seat.user.clone());
        if event == "request-office-map" {
            if seat.request_map(now_ms)
                && let Some(line) = &seat.line
            {
                line.bytes(self.map.event.clone());
            }
        } else {
            for reply in self.world.event(&id, event, &frame["payload"], now_ms) {
                if let Some(line) = &seat.line {
                    line.send(&reply);
                }
            }
        }
        if event == "request-spatial-state"
            && let Some(line) = &seat.line
        {
            line.send(&json!({"type":"event", "event":"map-edit-lock", "payload":{"editorUsername":null}}));
            line.bytes(self.map.revision.clone());
            line.send(&json!({"type":"event", "event":"signal-time", "payload":{"nowMs":self.epoch_ms.saturating_add(now_ms)}}));
        }
        if let Some(user) = refresh {
            self.record(&user, "refresh");
        }
        self.broadcast();
    }

    pub fn tick(&mut self, now_ms: u64) {
        let mut expired = Vec::new();
        let mut dropped = Vec::new();
        for (id, seat) in &mut self.seats {
            if now_ms.saturating_sub(seat.checked_ms) >= ACCESS_LIMIT_MS {
                expired.push((id.clone(), line::UNCHECKED));
                continue;
            }
            if seat.line.as_ref().is_some_and(Line::consented) {
                expired.push((id.clone(), (4000, "")));
                continue;
            }
            if seat.line.as_ref().is_some_and(Line::gone) {
                seat.disconnect(now_ms);
                self.world.drop_input(id);
                dropped.push(id.clone());
            }
            if let Some(at) = seat.dropped_ms {
                let elapsed = now_ms.saturating_sub(at);
                if elapsed >= RETURN_WINDOW_MS {
                    expired.push((id.clone(), line::ABORT));
                } else if !seat.away && elapsed >= GRACE_MS {
                    seat.away = true;
                    self.world.away(id);
                }
            }
        }
        for id in dropped {
            self.report("office.client.dropped", &id, None);
        }
        for (id, reason) in expired {
            self.remove(&id, reason);
        }
        self.world.tick(now_ms);
        let mut snapshot = self.world.capture();
        for (id, seat) in &mut self.seats {
            if let Some(line) = &seat.line {
                match seat.projection.frame(&mut snapshot, id) {
                    Ok(Some(frame)) => line.bytes(frame.into()),
                    Ok(None) => {}
                    Err(_) => line.close((4002, "")),
                }
            }
        }
        self.broadcast();
    }

    pub fn recheck(&mut self, user: Option<&str>, accounts: &Accounts, asked_ms: u64) {
        let mut removed = Vec::new();
        for (id, seat) in &mut self.seats {
            if user.is_some_and(|u| u != seat.user) || seat.checked_ms > asked_ms {
                continue;
            }
            match accounts.get(&seat.hash).filter(|a| a.username == seat.user) {
                None => removed.push((id.clone(), line::SIGNED_OUT)),
                Some(account) => {
                    if let Some(role) = &account.role {
                        seat.checked_ms = asked_ms;
                        if *role != seat.role {
                            seat.role.clone_from(role);
                            self.world.set_role(id, role);
                            if let Some(line) = &seat.line {
                                line.send(&json!({"type":"event","event":"office-role","payload":{"role":role}}));
                            }
                        }
                    } else {
                        removed.push((id.clone(), line::REVOKED));
                    }
                }
            }
        }
        for (id, reason) in removed {
            self.remove(&id, reason);
        }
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
        self.world.remove(id);
        self.report("office.client.left", id, Some(end.0));
        Some(seat.user)
    }

    fn remove(&mut self, id: &str, end: End) {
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

    fn report(&self, name: &str, id: &str, code: Option<u16>) {
        log(
            "info",
            name,
            json!({"roomId":self.id,"officeId":self.office.to_string(),"sessionId":id,"code":code,
            "clientCount":self.seats.values().filter(|s|s.line.is_some()).count()}),
        );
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
