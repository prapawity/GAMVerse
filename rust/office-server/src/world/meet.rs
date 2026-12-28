//! Invitations and recording consent belong to the current room incarnation.
//! The actor checks membership in storage before creating or acting on an invitation.
//! Offer sync and recording consent use the current session and room state.
mod map_change;
mod recording;
mod requests;
#[cfg(test)]
mod tests;
use super::{
    World,
    journeys::Aim,
    notices::{JourneyStatus, Notice},
    searches::{Answer, Pending, Request},
};
use office_rules::{Position, routes::Goal, zones::zone_at};
use recording::{Recording, RecordingPayload};
use requests::{Offer, Party, Requests};
use serde_json::{Value, json};
use std::collections::{BTreeMap, BTreeSet};

const MAX_ROOMS_TRIED: usize = 6;

#[derive(Clone)]
pub(super) enum MeetNotice {
    Snapshot { office: String, incarnation: String, revision: u64, offers: Vec<Offer>, request: Option<String> },
    Error { request: String, error: String },
    Outcome { offer: String, kind: &'static str, outcome: &'static str, walker: Party },
    Recording(RecordingPayload),
    Consent { zone: String, request: String, requester_name: String },
}
impl MeetNotice {
    pub(super) fn frame(self) -> Value {
        let (name, payload) = match self {
            Self::Snapshot { office, incarnation, revision, offers, request } => {
                let mut value = json!({"officeId":office,"roomIncarnationId":incarnation,"revision":revision,"offers":offers});
                if let Some(request) = request {
                    value["requestId"] = request.into();
                }
                ("meet-offers", value)
            }
            Self::Error { request, error } => ("meet-error", json!({"requestId":request,"error":error})),
            Self::Outcome { offer, kind, outcome, walker } => {
                ("meet-notice", json!({"offerId":offer,"offerKind":kind,"kind":outcome,"sessionId":walker.session_id,"name":walker.name()}))
            }
            Self::Recording(payload) => ("meeting-recording-state", json!(payload)),
            Self::Consent { zone, request, requester_name } => {
                ("meeting-recording-consent-request", json!({"zoneId":zone,"requestId":request,"requesterName":requester_name}))
            }
        };
        super::event(name, payload)
    }
}

#[derive(Default)]
pub(super) struct MeetState {
    requests: Requests,
    epochs: BTreeMap<String, u64>,
    accepting: BTreeMap<String, Accept>,
    trips: BTreeMap<String, Offer>,
    recording: Recording,
    recording_members: BTreeMap<String, String>,
    check_serial: u64,
    checking: Option<u64>,
}
struct Accept {
    offer: Offer,
    request: String,
    epochs: (u64, u64),
    rooms: Vec<usize>,
    room: usize,
    stage: u8,
    jobs: Option<Pending>,
    taken: Vec<Position>,
    occupied_seats: Vec<usize>,
    ready: bool,
    check_serial: u64,
    deadline_ms: u64,
}
fn available(p: &super::Person) -> bool {
    p.online() && !p.editing && !matches!(p.profile.status.as_str(), "do-not-disturb" | "away" | "in-meeting")
}
fn participant(id: &str, p: &super::Person) -> Party {
    Party { username: p.profile.username.clone(), session_id: id.into(), display_name: p.profile.display_name.clone() }
}
fn request(payload: &Value) -> Option<&str> {
    payload.get("requestId")?.as_str().filter(|s| !s.is_empty() && s.len() <= 64 && s.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_'))
}
fn problem(code: &str, name: &str) -> String {
    let words = match code {
        "invalid" => "This invitation could not be read. Please try again.",
        "gone" => "This invitation is no longer open.",
        "not-yours" => "This invitation belongs to somebody else.",
        "changed" => "This invitation changed. Please look at it again.",
        "being-accepted" => "This invitation is being accepted already.",
        "not-available" => "One of you is busy or away right now.",
        "no-membership" => "Only members of this office can do this.",
        "caller-locked" => "Your room is locked, so {name} cannot come in. Unlock it, or meet in a free room.",
        "room-locked" => "{name}'s room is locked. You can send a message instead.",
        "not-here" => "You cannot ask somebody to come to this place.",
        "no-free-room" => "There is no free meeting room right now. You can ask {name} to come to you.",
        _ => "This did not work. Please try again.",
    };
    words.replace("{name}", name)
}
impl World {
    fn meet_error(&mut self, id: &str, req: Option<&str>, error: String) {
        if let Some(request) = req {
            self.tell(id, Notice::Meet(MeetNotice::Error { request: request.into(), error }));
        }
    }
    fn meet_sync(&mut self, id: &str, request: Option<String>) {
        if self.target(id).is_none_or(|p| p.editing) {
            return;
        }
        self.tell(
            id,
            Notice::Meet(MeetNotice::Snapshot {
                office: self.talk.office.clone(),
                incarnation: self.talk.incarnation.clone(),
                revision: self.meets.requests.revision,
                offers: self.meets.requests.visible(id),
                request,
            }),
        );
    }
    fn meet_publish(&mut self, offers: &[Offer]) {
        let sessions: BTreeSet<_> = offers.iter().flat_map(|o| [o.from.session_id.clone(), o.to.session_id.clone()]).collect();
        for id in sessions {
            self.meet_sync(&id, None);
        }
    }
    pub fn meet_intent(&mut self, id: &str) {
        let epoch = self.meets.epochs.entry(id.into()).or_default();
        *epoch = epoch.saturating_add(1);
    }
    fn meet_epoch(&self, id: &str) -> u64 {
        self.meets.epochs.get(id).copied().unwrap_or(0)
    }
    pub fn meet_depart(&mut self, id: &str) {
        self.meet_intent(id);
        let changed = self.meets.requests.remove_session(id);
        self.meet_publish(&changed);
        self.meets.epochs.remove(id);
        self.meet_journey(id, &JourneyStatus::Cancelled);
        let pending: Vec<_> = self.meets.accepting.iter().filter(|(_, a)| a.offer.includes(id)).map(|(key, _)| key.clone()).collect();
        for key in pending {
            self.meet_accept_fail(&key, "gone");
        }
        let notices = self.meets.recording.disconnect(id);
        self.meet_emit(notices);
        self.meets.recording_members.remove(id);
    }
    fn meet_emit(&mut self, notices: Vec<(String, MeetNotice)>) {
        for (id, notice) in notices {
            self.tell(&id, Notice::Meet(notice));
        }
    }
    fn free_meet_rooms(&self, from: &str, to: &str) -> Vec<usize> {
        let (Some(a), Some(b)) = (self.people.get(from), self.people.get(to)) else { return vec![] };
        let mut rooms: Vec<_> = self
            .map
            .zones
            .iter()
            .enumerate()
            .filter(|(_, z)| {
                self.map.zone_metadata.get(&z.id).is_some_and(|m| m.0 == "meeting")
                    && !self.room_locked(&z.id)
                    && !self.people.values().any(|p| p.online() && !p.editing && inside(p.position, z))
            })
            .map(|(i, _)| i)
            .collect();
        let cost = |i: usize| {
            let z = &self.map.zones[i];
            (z.x - a.position.x).hypot(z.z - a.position.z) + (z.x - b.position.x).hypot(z.z - b.position.z)
        };
        rooms.sort_by(|&a, &b| cost(a).total_cmp(&cost(b)));
        rooms
    }
    fn meet_problem(&self, kind: &str, from: &str, to: &str) -> Option<&'static str> {
        let (Some(a), Some(b)) = (self.people.get(from), self.people.get(to)) else { return Some("not-available") };
        if a.profile.username == b.profile.username || !available(a) || !available(b) {
            return Some("not-available");
        }
        if kind == "meet" {
            return self.free_meet_rooms(from, to).is_empty().then_some("no-free-room");
        }
        if self.map.restrooms.iter().any(|z| inside(a.position, z)) {
            return Some("not-here");
        }
        zone_at(a.position, &self.map.zones, None).filter(|z| !self.room_may_enter(to, &z.id)).map(|_| "caller-locked")
    }
    pub fn meet_event(&mut self, id: &str, name: &str, payload: &Value, now: u64, authorized: bool) {
        if name == "meeting-recording-control" {
            self.recording_event(id, payload, now, authorized);
            return;
        }
        if !crate::protocol::valid_event(name, payload, true) {
            self.meet_error(id, request(payload), problem("invalid", ""));
            return;
        }
        self.meet_expire(now);
        if !authorized {
            self.meet_error(id, request(payload), problem("no-membership", ""));
            return;
        }
        if name == "meet-sync" {
            self.meet_sync(id, None);
            return;
        }
        if name == "meet-create" {
            self.meet_create(id, payload, now);
        }
        if name == "meet-action" {
            self.meet_action(id, payload, now);
        }
    }
    fn meet_create(&mut self, id: &str, payload: &Value, now: u64) {
        let (Some(req), Some(kind), Some(target)) = (request(payload), payload["kind"].as_str(), payload["targetSessionId"].as_str()) else { return };
        if self.meets.requests.replay(id, req) {
            self.meet_sync(id, Some(req.into()));
            return;
        }
        if let Some(code) = self.meet_problem(kind, id, target) {
            let name = self.people.get(target).map(|p| p.name()).unwrap_or("").to_owned();
            self.meet_error(id, Some(req), problem(code, &name));
            return;
        }
        let Some(to) = self.people.get(target) else { return };
        if zone_at(to.position, &self.map.zones, None).is_some_and(|z| {
            self.room_locked(&z.id)
                && !(self.map.zone_metadata.get(&z.id).is_some_and(|m| m.0 == "private") && self.private_owner(&z.id) == Some(to.profile.username.as_str()))
        }) {
            self.meet_error(id, Some(req), problem("room-locked", to.name()));
            return;
        }
        let (Some(from), Some(to)) = (self.people.get(id), self.people.get(target)) else { return };
        let (from, to) = (participant(id, from), participant(target, to));
        match self.meets.requests.create(req, kind, from, to, now.saturating_add(self.talk.epoch_ms), now, &self.talk.office, &self.talk.incarnation) {
            Ok(offer) => {
                self.meet_publish(&[offer]);
                self.meet_sync(id, Some(req.into()));
            }
            Err(error) => self.meet_error(id, Some(req), error.into()),
        }
    }
    fn meet_action(&mut self, id: &str, payload: &Value, now: u64) {
        let (Some(req), Some(key), Some(action), Some(revision)) =
            (request(payload), payload["offerId"].as_str(), payload["action"].as_str(), payload["expectedRevision"].as_u64())
        else {
            return;
        };
        let offer = match self.meets.requests.action(id, key, action, revision) {
            Ok(o) => o,
            Err(code) => {
                self.meet_error(id, Some(req), problem(code, ""));
                return;
            }
        };
        if offer.state != "pending" {
            self.meet_sync(id, Some(req.into()));
            return;
        }
        if action != "accept" {
            self.meets.requests.finish(key, if action == "cancel" { "cancelled" } else { "declined" });
            self.meet_publish(&[offer]);
            self.meet_sync(id, Some(req.into()));
            return;
        }
        if self.meets.accepting.contains_key(key) {
            self.meet_error(id, Some(req), problem("being-accepted", ""));
            return;
        }
        if let Some(code) = self.meet_problem(offer.kind, &offer.from.session_id, &offer.to.session_id) {
            self.meets.requests.finish(key, "unavailable");
            self.meet_publish(std::slice::from_ref(&offer));
            if code == "caller-locked" {
                self.meet_notice(&offer, "locked", &offer.to);
                self.meet_error(id, Some(req), problem("room-locked", offer.from.name()));
            } else {
                self.meet_error(id, Some(req), problem(code, offer.to.name()));
            }
            return;
        }
        if offer.kind == "join-me" {
            self.meets.requests.finish(key, "accepted");
            self.meet_publish(std::slice::from_ref(&offer));
            self.meet_sync(id, Some(req.into()));
            self.stop_travel(&offer.to.session_id, false);
            self.meets.trips.insert(offer.to.session_id.clone(), offer.clone());
            self.begin_journey(&offer.to.session_id, Aim::Person(offer.from.session_id.clone()), None, now);
            return;
        }
        let mut rooms = self.free_meet_rooms(&offer.from.session_id, &offer.to.session_id);
        rooms.truncate(MAX_ROOMS_TRIED);
        let epochs = (self.meet_epoch(&offer.from.session_id), self.meet_epoch(&offer.to.session_id));
        let deadline_ms = offer.expires_at_ms.saturating_sub(self.talk.epoch_ms);
        self.meets.accepting.insert(
            key.into(),
            Accept {
                offer,
                request: req.into(),
                epochs,
                rooms,
                room: 0,
                stage: 0,
                jobs: None,
                taken: vec![],
                occupied_seats: vec![],
                ready: false,
                check_serial: 0,
                deadline_ms,
            },
        );
    }
    fn meet_expire(&mut self, now: u64) {
        let offers = self.meets.requests.expire(now.saturating_add(self.talk.epoch_ms));
        self.meet_publish(&offers);
    }
    pub fn meet_tick(&mut self, now: u64) {
        self.meet_expire(now);
        let unavailable: Vec<_> = self.meets.requests.pending_parties().into_iter().filter(|id| self.people.get(id).is_none_or(|p| !available(p))).collect();
        for id in unavailable {
            if self.people.get(&id).is_some_and(|p| p.editing) {
                self.meet_intent(&id);
                let changed = self.meets.requests.remove_session(&id);
                self.meet_publish(&changed);
                self.meets.epochs.remove(&id);
                let pending: Vec<_> = self.meets.accepting.iter().filter(|(_, a)| a.offer.includes(&id)).map(|(key, _)| key.clone()).collect();
                for key in pending {
                    self.meet_accept_fail(&key, "gone");
                }
            } else {
                self.meet_depart(&id);
            }
        }
        let keys: Vec<_> = self.meets.accepting.keys().cloned().collect();
        for key in keys {
            self.meet_search(&key, now);
        }
        self.recording_tick(now);
    }
    fn accept_current(&self, a: &Accept) -> bool {
        self.meets.requests.get(&a.offer.id).is_some_and(|o| o.state == "pending" && o.revision == a.offer.revision)
            && self.meet_epoch(&a.offer.from.session_id) == a.epochs.0
            && self.meet_epoch(&a.offer.to.session_id) == a.epochs.1
            && self.meet_problem(a.offer.kind, &a.offer.from.session_id, &a.offer.to.session_id).is_none()
    }
    fn meet_search(&mut self, key: &str, now: u64) {
        let Some(mut a) = self.meets.accepting.remove(key) else { return };
        if !self.accept_current(&a) || now >= a.deadline_ms {
            self.meets.accepting.insert(key.into(), a);
            self.meet_accept_fail(key, "gone");
            return;
        }
        if a.ready {
            self.meets.accepting.insert(key.into(), a);
            return;
        }
        let Some(&room) = a.rooms.get(a.room) else {
            self.meets.accepting.insert(key.into(), a);
            self.meet_accept_fail(key, "no-free-room");
            return;
        };
        let walker = if a.stage == 0 { &a.offer.from.session_id } else { &a.offer.to.session_id };
        if let Some(job) = &mut a.jobs {
            if let Some(answer) = self.poll_route(walker, job) {
                a.jobs = None;
                if let Answer::Found(route, _) = answer {
                    a.taken.push(route.destination);
                    if let Some(seat) = route.seat {
                        a.occupied_seats.push(seat);
                    }
                    a.stage += 1;
                    if a.stage == 2 {
                        a.ready = true;
                    }
                } else {
                    a.stage = 0;
                    a.room += 1;
                    a.taken.clear();
                    a.occupied_seats.clear();
                }
            }
        } else {
            let Some(person) = self.people.get(walker) else { return };
            a.jobs = self
                .searches
                .submit(
                    &self.map,
                    walker,
                    Request {
                        occupied_seats: self.occupied_seat_indices(walker).into_iter().chain(a.occupied_seats.iter().copied()).collect(),
                        start: person.position,
                        driver: person.mount.driver(),
                        overlay: self.vehicles.grid.clone(),
                        revision: self.vehicles.revision,
                        goal: Goal::Room(room),
                        access: person.access.clone(),
                        taken: a.taken.clone(),
                        follow: false,
                        adjust: None,
                        recovery: None,
                    },
                )
                .ok();
        }
        self.meets.accepting.insert(key.into(), a);
    }
    fn meet_accept_fail(&mut self, key: &str, code: &str) {
        let Some(a) = self.meets.accepting.remove(key) else { return };
        self.meets.requests.finish(key, "unavailable");
        self.meet_publish(std::slice::from_ref(&a.offer));
        self.meet_error(&a.offer.to.session_id, Some(&a.request), problem(code, a.offer.to.name()));
    }
    pub fn meet_needs_check(&mut self) -> bool {
        if self.meets.checking.is_some() || !self.meets.accepting.values().any(|a| a.ready && a.check_serial == 0) {
            return false;
        }
        self.meets.check_serial = self.meets.check_serial.saturating_add(1).max(1);
        let serial = self.meets.check_serial;
        for a in self.meets.accepting.values_mut().filter(|a| a.ready && a.check_serial == 0) {
            a.check_serial = serial;
        }
        self.meets.checking = Some(serial);
        true
    }
    pub fn meet_checked(&mut self, authorized: bool, now: u64) {
        let Some(serial) = self.meets.checking.take() else { return };
        let keys: Vec<_> = self.meets.accepting.iter().filter(|(_, a)| a.check_serial == serial).map(|(key, _)| key.clone()).collect();
        for key in keys {
            let Some(a) = self.meets.accepting.get(&key) else { continue };
            let Some(&room) = a.rooms.get(a.room) else {
                self.meet_accept_fail(&key, "no-free-room");
                continue;
            };
            if !authorized {
                self.meet_accept_fail(&key, "failed");
                continue;
            }
            if !self.accept_current(a) || now >= a.deadline_ms {
                self.meet_accept_fail(&key, "gone");
                continue;
            }
            let zone = self.map.zones[room].id.clone();
            let offer = a.offer.clone();
            let request = a.request.clone();
            if !self.lock_for_meeting(&zone, &[offer.from.session_id.clone(), offer.to.session_id.clone()]) {
                if let Some(a) = self.meets.accepting.get_mut(&key) {
                    a.ready = false;
                    a.check_serial = 0;
                    a.room += 1;
                    a.stage = 0;
                    a.taken.clear();
                    a.occupied_seats.clear();
                }
                continue;
            }
            self.meets.accepting.remove(&key);
            self.meets.requests.finish(&key, "accepted");
            self.meet_publish(std::slice::from_ref(&offer));
            self.meet_sync(&offer.to.session_id, Some(request));
            for party in [&offer.from, &offer.to] {
                self.stop_travel(&party.session_id, false);
                self.meets.trips.insert(party.session_id.clone(), offer.clone());
                self.begin_room_journey(&party.session_id, &zone, None, now);
            }
        }
    }
    fn meet_notice(&mut self, offer: &Offer, outcome: &'static str, walker: &Party) {
        let listener = if walker.session_id == offer.to.session_id { &offer.from.session_id } else { &offer.to.session_id };
        self.tell(listener, Notice::Meet(MeetNotice::Outcome { offer: offer.id.clone(), kind: offer.kind, outcome, walker: walker.clone() }));
    }
    pub(super) fn meet_journey(&mut self, id: &str, status: &JourneyStatus) {
        let Some(offer) = self.meets.trips.get(id).cloned() else { return };
        let walker = if id == offer.from.session_id { &offer.from } else { &offer.to };
        let outcome = match status {
            JourneyStatus::Started(..) if offer.kind == "join-me" => Some("coming"),
            JourneyStatus::Started(..) => None,
            JourneyStatus::Arrived(..) if offer.kind == "meet" => None,
            JourneyStatus::Arrived(..) => Some("here"),
            JourneyStatus::Cancelled => Some("stopped"),
            JourneyStatus::Refused("person-left") => Some("stopped"),
            JourneyStatus::Refused("locked") => Some("locked"),
            JourneyStatus::Refused(_) => Some("no-way"),
        };
        if let Some(outcome) = outcome {
            self.meet_notice(&offer, outcome, walker);
        }
        if !matches!(status, JourneyStatus::Started(..)) {
            self.meets.trips.remove(id);
        }
    }
}
fn inside(at: Position, z: &office_rules::zones::VoiceZone) -> bool {
    (at.x - z.x).abs() <= z.width / 2. && (at.z - z.z).abs() <= z.depth / 2.
}
