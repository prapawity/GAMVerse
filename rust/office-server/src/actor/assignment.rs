//! Only the actor changes entry and voice access. HTTP waits for media
//! revocation without holding the database reader, the room or the registry.
use super::{Room, now_ms, oneshot};
use crate::fences::{Fence, Registry};

#[derive(Default)]
pub(super) struct Assignment {
    current: Option<Fence>,
    settled: Option<bool>,
    replies: Vec<oneshot::Sender<bool>>,
}

impl Assignment {
    pub fn sync(&mut self, room: &mut Room, registry: &Registry, request: Option<(Option<String>, oneshot::Sender<bool>)>) {
        let current = registry.state().current(room.office);
        if current != self.current {
            for reply in self.replies.drain(..) {
                let _ = reply.send(false);
            }
            let zones = current.as_ref().map_or(&[][..], |f| f.zone_ids.as_slice());
            room.world.set_fence(zones, now_ms());
            self.current = current;
            self.settled = None;
            room.broadcast();
        }
        if let Some((operation, reply)) = request {
            if let Some(operation) = operation {
                if self.current.as_ref().is_some_and(|f| f.operation_id == operation) && self.replies.len() < super::CONTROL_QUEUE {
                    self.replies.push(reply);
                } else {
                    let _ = reply.send(false);
                }
            } else {
                let _ = reply.send(true);
            }
        }
        self.poll(room);
    }
    pub fn poll(&mut self, room: &Room) {
        if self.replies.is_empty() {
            return;
        }
        self.replies.retain(|r| !r.is_closed());
        if let Some(fence) = &self.current
            && let Some(ok) = self.settled.or_else(|| room.world.fence_ready(&fence.zone_ids))
        {
            self.settled = Some(ok);
            for reply in self.replies.drain(..) {
                let _ = reply.send(ok);
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{
        fences::tests::sample,
        room_tests::{account, opening, room_from_map},
    };
    use office_server::{protocol::decode_server, world::VoiceJob};
    use serde_json::{Value, json};

    #[test]
    fn preparing_blocks_entry_snapshots_and_grants_until_release_even_when_livekit_stalls() {
        for success in [false, true] {
            let mut data: Value = serde_json::from_str(include_str!("../../tests/finished-map.json")).unwrap();
            data["zones"][0]["kind"] = "private".into();
            data["zones"][0]["ownerUsername"] = "alice".into();
            data["map"]["config"]["layout"]["zones"] = data["zones"].clone();
            let (mut room, _activity) = room_from_map(data);
            let (o, mut rx) = opening(json!({"type":"join","options":{"lastPosition":{"x":12,"z":0}}}), "alice");
            let line = o.line.id;
            let id = room.enter(o, Some(account("alice", Some("user"))), 1, 1).unwrap();
            assert!(room.world.voice_grant(&id).is_some());
            let mut pending = super::super::social::Queue::default();
            pending.receive(
                &mut room,
                crate::room::Input {
                    session: id.clone(),
                    line_id: line,
                    frame: json!({"event":"private-zone-access-request","payload":{"zoneId":"studio","requestId":"earlier"}}),
                },
                now_ms(),
            );
            let work = pending.batch();
            while rx.packets.try_recv().is_ok() {}
            let mut assignment = Assignment::default();
            let registry = Registry::default();
            let f = sample(room.office);
            registry.state().prepare(room.office, f.clone(), 1000).unwrap();
            let (tx, mut answer) = oneshot::channel();
            assignment.sync(&mut room, &registry, Some((Some(f.operation_id.clone()), tx)));
            let (tx, mut duplicate) = oneshot::channel();
            assignment.sync(&mut room, &registry, Some((Some(f.operation_id.clone()), tx)));
            assert!(answer.try_recv().is_err());
            assert!(!room.world.room_may_enter(&id, "studio"));
            assert!(room.world.voice_grant(&id).is_none());
            let (_, identity, epoch) = room.world.spotlight_token_context(&id, false, true).unwrap();
            assert_eq!(room.world.audiences(), [(format!("office-{}-spotlight-{epoch}", room.office), vec![identity])].into());
            assert!(!room.world.begin_desk(&id, "studio", 12., 0., None, 2));
            let mut deletes = room.world.voice_jobs().into_iter().filter_map(|job| match job {
                VoiceJob::Delete { zone, room } => Some((zone, room)),
                _ => None,
            });
            let (zone, old) = deletes.next().unwrap();
            assert!(deletes.next().is_none());
            room.tick(50);
            assert!(room.world.social_event(&id, "conversation-snapshot-request", &json!({}), 51, true)[0]["payload"]["conversation"].is_null());
            room.world.voice_deleted(&zone, "stale-room", true, 52);
            assignment.poll(&room);
            assert!(answer.try_recv().is_err());
            room.world.voice_deleted(&zone, &old, success, 53);
            assignment.poll(&room);
            assert_eq!(answer.try_recv(), Ok(success));
            assert_eq!(duplicate.try_recv(), Ok(success));
            assert!(room.world.voice_grant(&id).is_none());
            assert!(registry.state().rollback(room.office, &f, 1001));
            assignment.sync(&mut room, &registry, None);
            assert!(room.world.room_may_enter(&id, "studio"));
            assert_eq!(room.world.voice_grant(&id).unwrap().available, success);
            work.finish(&mut room, true, Some(&std::collections::BTreeMap::from([("studio".into(), "alice".into())])));
            let frames: Vec<_> = std::iter::from_fn(|| rx.packets.try_recv().ok()).filter_map(|p| decode_server(&p.bytes)).collect();
            assert!(frames.iter().any(|f| f["event"] == "private-zone-result" && f["payload"]["requestId"] == "earlier" && f["payload"]["ok"] == false));
            assert!(!frames.iter().any(|f| f["event"] == "private-zone-access"));
        }
    }
}
