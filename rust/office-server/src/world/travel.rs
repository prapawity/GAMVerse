//! One owner of movement per person. A request, its receiver and the active
//! walk have the same lifetime. The work limiter survives changes of intent.
use super::{
    Person, World,
    following::Follow,
    journeys::{Aim, Journey},
    notices::JourneyStatus,
};
use office_rules::Position;
use serde_json::Value;
use std::time::Duration;

const REQUEST_INTERVAL_MS: u64 = 500;

pub(super) enum Travel {
    Journey(Journey),
    Follow(Follow),
}

impl Person {
    pub(super) fn available(&self) -> bool {
        self.connected && self.online()
    }
    pub(super) fn admit_search(&mut self, now: u64) -> bool {
        if now < self.next_search_ms {
            return false;
        }
        self.next_search_ms = now.saturating_add(REQUEST_INTERVAL_MS);
        true
    }
    pub(super) fn name(&self) -> &str {
        if !self.profile.display_name.is_empty() { &self.profile.display_name } else { &self.profile.username }
    }
    pub(super) fn reserved(&self) -> Position {
        match &self.travel {
            Some(Travel::Journey(j)) => j.destination().unwrap_or(self.position),
            _ => self.position,
        }
    }
}

impl World {
    pub fn observe_search_times(&mut self, tx: std::sync::mpsc::SyncSender<(Duration, Duration)>) {
        self.searches.timings = Some(tx);
    }

    pub(super) fn target(&self, id: &str) -> Option<&Person> {
        self.people.get(id).filter(|p| p.available())
    }

    pub(super) fn interaction(&mut self, id: &str, name: &str, payload: &Value, now: u64) -> Vec<Value> {
        if !crate::protocol::valid_event(name, payload, true) {
            return if name == "sit" { vec![super::event("auto-move-status", serde_json::json!({"status":"unreachable"}))] } else { vec![] };
        }
        let Some(p) = self.people.get_mut(id).filter(|p| p.available()) else { return vec![] };
        let request = payload.get("requestId").and_then(Value::as_str);
        match name {
            "stand" => p.sitting = None,
            "sit" => {
                if let Some(reference) = payload["seatId"].as_str() {
                    self.sit(id, reference, request.map(str::to_owned), now);
                }
            }
            "vehicle" | "vehicle-interact" => self.vehicle_event(id, payload.get("propId").and_then(Value::as_str), name == "vehicle-interact"),
            "return-to-desk" => {
                let message = if p.teleport_limiter.admit(now) { "Desk travel is unavailable." } else { "Desk lookup is busy. Try again shortly." };
                let mut reply = serde_json::json!({"status":"unreachable","message":message});
                if let Some(r) = request {
                    reply["requestId"] = r.into();
                }
                return vec![super::event("auto-move-status", reply)];
            }
            // The retired rollingChair action always leaves the wire field false.
            _ => {}
        }
        vec![]
    }

    pub(super) fn travel_event(&mut self, id: &str, name: &str, payload: &Value, now: u64) {
        if self.target(id).is_none() {
            return;
        }
        let request = payload.get("requestId").and_then(Value::as_str).map(str::to_owned);
        match name {
            "auto-move" => {
                let (Some(x), Some(z)) = (payload["x"].as_f64(), payload["z"].as_f64()) else { return };
                let at = Position { x, z };
                self.begin_journey(id, Aim::Place { at, double: payload["doubleClick"] == true }, request, now);
            }
            "auto-move-to-player" => {
                if let Some(target) = payload["targetSessionId"].as_str() {
                    self.begin_journey(id, Aim::Person(target.into()), request, now);
                }
            }
            "auto-move-to-restroom" => self.begin_journey(id, Aim::Restroom, request, now),
            "auto-move-cancel" => self.stop_travel(id, true),
            "follow-player" => {
                if let Some(target) = payload["targetSessionId"].as_str() {
                    self.begin_follow(id, target, now);
                }
            }
            "follow-stop" => self.stop_follow(id, "stopped"),
            "follow-cancel" => {
                let Some(follower) = payload["followerSessionId"].as_str() else { return };
                if matches!(self.people.get(follower).and_then(|p| p.travel.as_ref()), Some(Travel::Follow(f)) if f.target == id) {
                    self.stop_follow(follower, "cancelled");
                }
            }
            _ => {}
        }
    }

    pub(super) fn stop_travel(&mut self, id: &str, announce: bool) {
        let Some(person) = self.people.get_mut(id) else { return };
        match person.travel.take() {
            Some(Travel::Follow(f)) => f.end(self, id, "stopped"),
            Some(Travel::Journey(j)) => {
                person.riding_horse = false;
                if announce {
                    self.tell(id, j.notice(JourneyStatus::Cancelled));
                } else {
                    self.meet_journey(id, &JourneyStatus::Cancelled);
                    self.approach_outcome(id, j.request_id.as_deref(), &JourneyStatus::Cancelled);
                }
            }
            None => {}
        }
    }

    pub(super) fn depart(&mut self, id: &str) {
        self.stop_travel(id, false);
        let visitors: Vec<_> = self
            .people
            .iter()
            .filter_map(|(other, p)| {
                let target = match p.travel.as_ref()? {
                    Travel::Journey(j) => j.target()?,
                    Travel::Follow(f) => &f.target,
                };
                (target == id).then(|| other.clone())
            })
            .collect();
        for other in visitors {
            let Some(person) = self.people.get_mut(&other) else { continue };
            let Some(travel) = person.travel.take() else { continue };
            match travel {
                Travel::Journey(j) => {
                    person.riding_horse = false;
                    self.tell(&other, j.notice(JourneyStatus::Refused("person-left")));
                }
                Travel::Follow(f) => f.end(self, &other, "target-left"),
            }
        }
    }

    pub(super) fn advance_travel(&mut self, now: u64) {
        let roster = self.roster.get_or_insert_with(|| self.people.keys().cloned().collect()).clone();
        let start = self.ways.begin(roster.len());
        for index in (start..roster.len()).chain(0..start) {
            self.ways.visiting(index);
            let id = &roster[index];
            let Some(mut travel) = self.people.get_mut(id).and_then(|p| p.travel.take()) else { continue };
            let keep = match &mut travel {
                Travel::Journey(j) => j.tick(self, id, now),
                Travel::Follow(f) => f.tick(self, id, now),
            };
            let Some(person) = self.people.get_mut(id) else { continue };
            if keep {
                person.travel = Some(travel);
            } else {
                person.riding_horse = false;
            }
        }
    }
}
