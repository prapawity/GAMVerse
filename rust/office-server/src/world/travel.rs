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

    pub(super) fn travel_event(&mut self, id: &str, name: &str, payload: &Value, now: u64) {
        if self.target(id).is_none() {
            return;
        }
        let request = payload.get("requestId").and_then(Value::as_str).map(str::to_owned);
        match name {
            "auto-move" => {
                let at = Position { x: payload["x"].as_f64().unwrap(), z: payload["z"].as_f64().unwrap() };
                self.begin_journey(id, Aim::Place { at, double: payload["doubleClick"] == true }, request, now);
            }
            "auto-move-to-player" => self.begin_journey(id, Aim::Person(payload["targetSessionId"].as_str().unwrap().into()), request, now),
            "auto-move-to-restroom" => self.begin_journey(id, Aim::Restroom, request, now),
            "auto-move-cancel" => self.stop_travel(id, true),
            "follow-player" => self.begin_follow(id, payload["targetSessionId"].as_str().unwrap(), now),
            "follow-stop" => self.stop_follow(id, "stopped"),
            "follow-cancel" => {
                let follower = payload["followerSessionId"].as_str().unwrap();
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
            let person = self.people.get_mut(&other).unwrap();
            match person.travel.take().unwrap() {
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
        for id in roster.iter() {
            let Some(mut travel) = self.people.get_mut(id).and_then(|p| p.travel.take()) else { continue };
            let keep = match &mut travel {
                Travel::Journey(j) => j.tick(self, id, now),
                Travel::Follow(f) => f.tick(self, id, now),
            };
            let person = self.people.get_mut(id).unwrap();
            if keep {
                person.travel = Some(travel);
            } else {
                person.riding_horse = false;
            }
        }
    }
}
