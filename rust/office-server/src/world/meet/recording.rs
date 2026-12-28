use super::{MeetNotice, World};
use serde::Serialize;
use serde_json::Value;
use std::collections::{BTreeMap, BTreeSet};

const CONSENT_TIMEOUT_MS: u64 = 60_000;
const REQUEST_COOLDOWN_MS: u64 = 3_000;
const ARRIVAL: &str = "Somebody new entered, so the recording ended. Ask everyone again to continue.";
const ARRIVAL_BEFORE_START: &str = "Somebody new entered. Ask everyone again to record.";
const JOIN_FIRST: &str = "Join the meeting room before recording.";
const UNAVAILABLE: &str = "This recording request is no longer available.";
#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub(in crate::world) struct RecordingPayload {
    zone_id: String,
    request_id: String,
    status: &'static str,
    #[serde(skip_serializing_if = "Option::is_none")]
    requester_session_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    requester_name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    participant_count: Option<usize>,
    #[serde(skip_serializing_if = "Option::is_none")]
    accepted_count: Option<usize>,
    #[serde(skip_serializing_if = "Option::is_none")]
    declined_by: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    message: Option<String>,
}
impl RecordingPayload {
    fn new(zone: &str, request: &str, status: &'static str) -> Self {
        Self {
            zone_id: zone.into(),
            request_id: request.into(),
            status,
            requester_session_id: None,
            requester_name: None,
            participant_count: None,
            accepted_count: None,
            declined_by: None,
            message: None,
        }
    }
}
struct RecordingRequest {
    request: String,
    zone: String,
    requester: String,
    name: String,
    participants: BTreeMap<String, String>,
    accepted: BTreeSet<String>,
    started: bool,
    deadline: Option<u64>,
}
impl RecordingRequest {
    fn payload(&self, status: &'static str) -> RecordingPayload {
        let mut p = RecordingPayload::new(&self.zone, &self.request, status);
        p.requester_session_id = Some(self.requester.clone());
        p
    }
    fn broadcast(&self, p: RecordingPayload) -> Vec<(String, MeetNotice)> {
        self.participants.keys().map(|id| (id.clone(), MeetNotice::Recording(p.clone()))).collect()
    }
    fn report_consent(&mut self) -> Vec<(String, MeetNotice)> {
        let accepted = self.participants.keys().filter(|id| self.accepted.contains(*id)).count();
        if accepted == self.participants.len() {
            self.deadline = None;
            let mut p = self.payload("approved");
            p.requester_name = Some(self.name.clone());
            p.participant_count = Some(self.participants.len());
            self.broadcast(p)
        } else {
            let mut p = RecordingPayload::new(&self.zone, &self.request, "consent-progress");
            p.accepted_count = Some(accepted);
            p.participant_count = Some(self.participants.len());
            vec![(self.requester.clone(), MeetNotice::Recording(p))]
        }
    }
}
#[derive(Default)]
pub(super) struct Recording {
    requests: BTreeMap<String, RecordingRequest>,
    last_request: BTreeMap<String, u64>,
}
impl Recording {
    fn finish(&mut self, zone: &str, status: &'static str, declined: Option<String>, message: Option<&str>) -> Vec<(String, MeetNotice)> {
        let Some(r) = self.requests.remove(zone) else { return vec![] };
        let mut p = r.payload(status);
        p.declined_by = declined;
        p.message = message.map(str::to_owned);
        r.broadcast(p)
    }
    pub(super) fn request(&mut self, id: &str, zone: &str, request: &str, members: Vec<(String, String)>, now: u64) -> Option<Vec<(String, MeetNotice)>> {
        if self.last_request.get(id).is_some_and(|at| now.saturating_sub(*at) < REQUEST_COOLDOWN_MS) {
            return None;
        }
        self.last_request.insert(id.into(), now);
        if self.requests.contains_key(zone) {
            return None;
        }
        let name = members.iter().find(|(session, _)| session == id)?.1.clone();
        let mut notices: Vec<_> = members
            .iter()
            .filter(|(session, _)| session != id)
            .map(|(session, _)| (session.clone(), MeetNotice::Consent { zone: zone.into(), request: request.into(), requester_name: name.clone() }))
            .collect();
        let mut p = RecordingPayload::new(zone, request, if members.len() == 1 { "approved" } else { "awaiting-consent" });
        p.requester_name = Some(name.clone());
        p.participant_count = Some(members.len());
        notices.push((id.into(), MeetNotice::Recording(p)));
        let deadline = (members.len() > 1).then(|| now.saturating_add(CONSENT_TIMEOUT_MS));
        self.requests.insert(
            zone.into(),
            RecordingRequest {
                request: request.into(),
                zone: zone.into(),
                requester: id.into(),
                name,
                participants: members.into_iter().collect(),
                accepted: BTreeSet::from([id.into()]),
                started: false,
                deadline,
            },
        );
        Some(notices)
    }
    pub(super) fn consent(&mut self, id: &str, zone: &str, request: &str, accepted: bool) -> Option<Vec<(String, MeetNotice)>> {
        let r = self.requests.get_mut(zone)?;
        if r.request != request || r.started || !r.participants.contains_key(id) || r.accepted.contains(id) {
            return None;
        }
        if !accepted {
            let name = r.participants.get(id).cloned();
            return Some(self.finish(zone, "declined", name, None));
        }
        r.accepted.insert(id.into());
        Some(r.report_consent())
    }
    pub(super) fn started(&mut self, id: &str, zone: &str, request: &str) -> Option<Vec<(String, MeetNotice)>> {
        let r = self.requests.get_mut(zone)?;
        if r.request != request || r.requester != id || r.started || r.participants.keys().any(|id| !r.accepted.contains(id)) {
            return None;
        }
        r.started = true;
        r.deadline = None;
        let mut p = r.payload("recording");
        p.requester_name = Some(r.name.clone());
        p.participant_count = Some(r.participants.len());
        Some(r.broadcast(p))
    }
    pub(super) fn stop(&mut self, id: &str, zone: &str, request: &str) -> Option<Vec<(String, MeetNotice)>> {
        let r = self.requests.get(zone)?;
        if r.request != request || r.requester != id {
            return None;
        }
        Some(self.finish(zone, "stopped", None, None))
    }
    pub(super) fn report(&mut self, id: &str, zone: &str, request: &str) -> Vec<(String, MeetNotice)> {
        let mut notices = vec![];
        let r = self.requests.get_mut(zone).filter(|r| r.participants.contains_key(id));
        if r.as_ref().is_none_or(|r| r.request != request) {
            notices.push((id.into(), MeetNotice::Recording(RecordingPayload::new(zone, request, "none"))));
        }
        let Some(r) = r else { return notices };
        if !r.started {
            if r.requester == id {
                notices.extend(r.report_consent());
            } else if !r.accepted.contains(id) {
                notices.push((id.into(), MeetNotice::Consent { zone: zone.into(), request: r.request.clone(), requester_name: r.name.clone() }));
            }
        } else {
            let mut p = r.payload("recording");
            p.requester_name = Some(r.name.clone());
            p.participant_count = Some(r.participants.len());
            notices.push((id.into(), MeetNotice::Recording(p)));
        }
        notices
    }
    pub(super) fn left(&mut self, id: &str, zone: &str) -> Vec<(String, MeetNotice)> {
        let Some(r) = self.requests.get_mut(zone).filter(|r| r.participants.contains_key(id)) else { return vec![] };
        if r.requester == id {
            let status = if r.started { "stopped" } else { "cancelled" };
            return self.finish(zone, status, None, None);
        }
        let waited_for = !r.accepted.contains(id);
        r.participants.remove(id);
        if !r.started && waited_for { r.report_consent() } else { vec![] }
    }
    pub(super) fn arrived(&mut self, id: &str, zone: &str, name: &str) -> Vec<(String, MeetNotice)> {
        let Some(r) = self.requests.get_mut(zone) else { return vec![] };
        if r.accepted.contains(id) {
            r.participants.insert(id.into(), name.into());
            vec![]
        } else {
            let msg = if r.started { ARRIVAL } else { ARRIVAL_BEFORE_START };
            self.finish(zone, "cancelled", None, Some(msg))
        }
    }
    pub(super) fn disconnect(&mut self, id: &str) -> Vec<(String, MeetNotice)> {
        let zones: Vec<_> = self.requests.keys().cloned().collect();
        let mut notices = vec![];
        for zone in zones {
            notices.extend(self.left(id, &zone));
        }
        self.last_request.remove(id);
        notices
    }
    pub(super) fn expire(&mut self, now: u64) -> Vec<(String, MeetNotice)> {
        let zones: Vec<_> = self.requests.iter().filter(|(_, r)| r.deadline.is_some_and(|at| at <= now)).map(|(zone, _)| zone.clone()).collect();
        zones.iter().flat_map(|zone| self.finish(zone, "expired", None, None)).collect()
    }
}
impl World {
    pub(super) fn recording_event(&mut self, id: &str, payload: &Value, now: u64, authorized: bool) {
        if !crate::protocol::valid_event("meeting-recording-control", payload, true) {
            return;
        }
        let (Some(action), Some(zone), Some(request)) = (payload["action"].as_str(), payload["zoneId"].as_str(), payload["requestId"].as_str()) else { return };
        if action == "status" && !authorized {
            self.meet_emit(vec![(id.into(), MeetNotice::Recording(RecordingPayload::new(zone, request, "none")))]);
            return;
        }
        if action == "status" {
            let notices = self.meets.recording.report(id, zone, request);
            self.meet_emit(notices);
            return;
        }
        if !authorized
            || self.target(id).is_none_or(|p| p.zone_id.as_deref() != Some(zone))
            || self.map.zone_metadata.get(zone).is_none_or(|meta| meta.0 != "meeting")
        {
            let mut p = RecordingPayload::new(zone, request, "error");
            p.message = Some(JOIN_FIRST.into());
            self.meet_emit(vec![(id.into(), MeetNotice::Recording(p))]);
            return;
        }
        let result = match action {
            "request" => {
                let members = self
                    .people
                    .iter()
                    .filter(|(_, p)| p.online() && p.zone_id.as_deref() == Some(zone))
                    .map(|(id, p)| (id.clone(), p.profile.display_name.clone()))
                    .collect();
                self.meets.recording.request(id, zone, request, members, now)
            }
            "consent" => self.meets.recording.consent(id, zone, request, payload["accepted"] == true),
            "started" => self.meets.recording.started(id, zone, request),
            "stop" => self.meets.recording.stop(id, zone, request),
            _ => None,
        };
        let notices = result.unwrap_or_else(|| {
            let mut p = RecordingPayload::new(zone, request, "error");
            p.message = Some(UNAVAILABLE.into());
            vec![(id.into(), MeetNotice::Recording(p))]
        });
        self.meet_emit(notices);
    }
    pub(super) fn recording_tick(&mut self, now: u64) {
        let members: BTreeMap<_, _> = self
            .people
            .iter()
            .filter(|(_, p)| p.online())
            .filter_map(|(id, p)| {
                let zone = p.zone_id.as_ref()?;
                self.map.zone_metadata.get(zone).filter(|meta| meta.0 == "meeting").map(|_| (id.clone(), zone.clone()))
            })
            .collect();
        let old = std::mem::replace(&mut self.meets.recording_members, members);
        let mut notices = vec![];
        for (id, zone) in &old {
            if self.meets.recording_members.get(id) != Some(zone) {
                notices.extend(self.meets.recording.left(id, zone));
            }
        }
        for (id, zone) in &self.meets.recording_members {
            if old.get(id) != Some(zone) {
                let name = self.people.get(id).map(|p| p.profile.display_name.as_str()).unwrap_or("Participant");
                notices.extend(self.meets.recording.arrived(id, zone, name));
            }
        }
        notices.extend(self.meets.recording.expire(now));
        self.meet_emit(notices);
    }
}
