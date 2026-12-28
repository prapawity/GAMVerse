//! Preserve order (including an immediate start and arrival) and construct
//! event envelopes only when the room drains directed messages.
use super::{FinishedMap, World, event};
use office_rules::Position;
use serde_json::{Value, json};

pub(super) enum JourneyStatus {
    Started(Position, u32),
    Arrived(Position),
    Cancelled,
    Refused(&'static str),
}
pub(super) enum Notice {
    Wave { sender: String, username: String, name: String },
    Shot(std::sync::Arc<super::signals::Shot>),
    Hit(String),
    Journey { aim: &'static str, request_id: Option<String>, name: Option<String>, status: JourneyStatus },
    DeskCancelled(Option<String>),
    Follow { status: &'static str, target: String, name: Option<String> },
    Alert { follower: String, name: String },
    Ended { follower: String, reason: &'static str },
    MovedAside(&'static str),
    Zone(Option<String>, bool),
    ZoneLocks(Vec<String>),
    PrivateSnapshot(super::private_access::Snapshot),
    PrivateResult(super::private_access::ResultNotice),
    SeatOffer(Option<usize>),
    VehicleStatus(&'static str),
    Entered(std::sync::Arc<str>),
    Exited,
    GhostHint,
    Meet(super::meet::MeetNotice),
    Talk(super::conversations::TalkNotice),
    Spotlight(super::spotlight::SpotlightNotice),
}

impl Notice {
    pub fn frame(self, map: &FinishedMap) -> Value {
        match self {
            Self::Wave { sender, username, name } => event("wave-notification", json!({"senderSessionId":sender,"senderUsername":username,"senderName":name})),
            Self::Shot(shot) => shot.frame(),
            Self::Hit(name) => event("blaster-hit", json!({"shooterName":name})),
            Self::Journey { aim, request_id, name, status } => {
                let mut payload = match status {
                    JourneyStatus::Started(at, seq) => json!({"status":"started","lastMoveSeq":seq,"destination":{"x":at.x,"z":at.z}}),
                    JourneyStatus::Arrived(at) => json!({"status":"arrived","destination":{"x":at.x,"z":at.z}}),
                    JourneyStatus::Cancelled => json!({"status":"cancelled"}),
                    JourneyStatus::Refused(reason) => json!({"status":if reason == "in-the-way" {"blocked"} else {"unreachable"},"reason":reason}),
                };
                payload["aim"] = aim.into();
                if let Some(id) = request_id {
                    payload["requestId"] = id.into();
                }
                if let Some(name) = name {
                    payload["name"] = name.into();
                }
                event("auto-move-status", payload)
            }
            Self::DeskCancelled(request_id) => {
                let mut payload = json!({"status":"cancelled","aim":"desk","message":"The office desk map changed. Choose your desk again."});
                if let Some(id) = request_id {
                    payload["requestId"] = id.into();
                }
                event("auto-move-status", payload)
            }
            Self::Follow { status, target, name } => {
                let mut payload = json!({"status":status,"targetSessionId":target});
                if let Some(name) = name {
                    payload["targetName"] = name.into();
                }
                event("follow-status", payload)
            }
            Self::Alert { follower, name } => event("follow-alert", json!({"followerSessionId":follower,"followerName":name})),
            Self::Ended { follower, reason } => event("follow-ended", json!({"followerSessionId":follower,"reason":reason})),
            Self::MovedAside(why) => event("moved-aside", json!({"why":why})),
            Self::SeatOffer(index) => {
                event("seat-offer", index.and_then(|i| map.seats.get(i)).map_or(Value::Null, |seat| json!({"seatId":seat.id.as_ref(),"lie":seat.bed})))
            }
            Self::VehicleStatus(status) => event("vehicle-interact-status", json!({"status":status})),
            Self::Entered(vehicle) => event("vehicle-interact-status", json!({"status":"entered","vehicleId":vehicle.as_ref()})),
            Self::Exited => event("vehicle-exited", json!({})),
            Self::Meet(notice) => notice.frame(),
            Self::Talk(notice) => notice.frame(),
            Self::Spotlight(notice) => notice.frame(),
            Self::GhostHint => event("ghost-mode-hint", json!({})),
            Self::ZoneLocks(zones) => event("zone-locks", json!({"zoneIds":zones})),
            Self::PrivateSnapshot(snapshot) => event("private-zone-access", serde_json::to_value(snapshot).unwrap_or(Value::Null)),
            Self::PrivateResult(result) => event("private-zone-result", serde_json::to_value(result).unwrap_or(Value::Null)),
            Self::Zone(id, locked) => {
                let zone = id.as_ref().and_then(|id| map.zone_metadata.get(id));
                let (kind, name) = zone.map_or(("public", "Public"), |(kind, name)| (kind.as_str(), name.as_str()));
                event("media-zone", json!({"zoneId":id,"kind":kind,"name":name,"locked":locked}))
            }
        }
    }
}

impl World {
    pub(super) fn tell(&mut self, id: &str, notice: Notice) {
        if let Notice::Journey { status, request_id, .. } = &notice {
            self.meet_journey(id, status);
            self.approach_outcome(id, request_id.as_deref(), status);
        }
        self.directed.push((id.to_owned(), notice));
    }
    // Map edits that only relocate an occupant through collision publish
    // spatial changes after the map. Access changes publish immediately.
    pub fn before_map(&mut self, voice_changed: bool) -> Vec<(String, Value)> {
        if voice_changed {
            return self.take_directed();
        }
        let mut outgoing = Vec::new();
        for (id, notice) in std::mem::take(&mut self.directed) {
            if matches!(notice, Notice::Zone(..) | Notice::ZoneLocks(..) | Notice::Talk(super::conversations::TalkNotice::Presence { .. })) {
                self.directed.push((id, notice));
            } else {
                outgoing.push((id, notice.frame(&self.map)));
            }
        }
        outgoing
    }
    pub fn take_directed(&mut self) -> Vec<(String, Value)> {
        std::mem::take(&mut self.directed).into_iter().map(|(id, notice)| (id, notice.frame(&self.map))).collect()
    }
}

pub(super) enum Broadcast {
    Jump(String),
    Reaction { id: String, emoji: String },
    Ghost { id: String, enabled: bool },
    Spotlight(std::sync::Arc<super::spotlight::SpotlightImage>),
    Availability { id: String, profile: super::Availability, request: Option<String> },
}
impl Broadcast {
    fn frame(self) -> Value {
        match self {
            Self::Jump(id) => event("player-jump", json!({"sessionId":id})),
            Self::Ghost { id, enabled } => event("ghost-mode-status", json!({"sessionId":id,"enabled":enabled})),
            Self::Reaction { id, emoji } => event("reaction", json!({"sessionId":id,"emoji":emoji})),
            Self::Spotlight(image) => image.frame(),
            Self::Availability { id, profile, request } => {
                let mut payload = json!({"sessionId":id,"status":profile.status,"customStatus":profile.custom});
                if let Some(request) = request {
                    payload["requestId"] = request.into();
                }
                event("user-status", payload)
            }
        }
    }
}
impl World {
    pub(super) fn queue_broadcast(&mut self, frame: Broadcast) {
        if self.broadcasts.len() < 1024 {
            self.broadcasts.push(frame);
        }
    }
    pub fn take_broadcasts(&mut self) -> Vec<Value> {
        std::mem::take(&mut self.broadcasts).into_iter().map(Broadcast::frame).collect()
    }
}
