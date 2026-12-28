//! Bounded LiveKit work. Rotation replies are tied to the retired room name.
//! Never let a late completion reopen an unrelated epoch.
use crate::{log, media::Media, now_ms, room::Room};
use office_server::world::VoiceJob;
use serde_json::json;
use std::{collections::VecDeque, sync::Arc};
use tokio::task::JoinSet;
const DRAIN_TIMEOUT: std::time::Duration = std::time::Duration::from_secs(6);
const MAX_ACTIVE: usize = 16;
const MAX_QUEUED: usize = 2048;
type ResultJob = Option<(VoiceJob, bool)>;
pub(super) struct Jobs {
    service: Arc<Media>,
    active: JoinSet<(VoiceJob, bool)>,
    waiting: VecDeque<VoiceJob>,
}
impl Jobs {
    pub fn new(service: Arc<Media>) -> Self {
        Self { service, active: JoinSet::new(), waiting: VecDeque::new() }
    }
    pub fn active(&self) -> bool {
        !self.active.is_empty()
    }
    pub async fn next(&mut self) -> ResultJob {
        self.active.join_next().await.and_then(Result::ok)
    }
    pub fn apply(&mut self, room: &mut Room, result: ResultJob) {
        match result {
            Some((VoiceJob::Delete { zone, room: name }, ok)) => {
                room.world.voice_deleted(&zone, &name, ok, now_ms());
                room.broadcast();
            }
            Some((VoiceJob::SpotlightRemove { reply: Some((id, expected)), .. }, false)) => {
                if let Some(line) = room.seats.get(&id).and_then(|s| s.line.as_ref()).filter(|l| l.id == expected && !l.gone() && !l.consented()) {
                    line.send(&json!({"type":"event","event":"spotlight-error","payload":{"error":"Spotlight command failed."}}));
                }
            }
            _ => {}
        }
    }
    fn launch(&mut self, job: VoiceJob, closing: bool) {
        let service = self.service.clone();
        self.active.spawn(async move {
            let ok = match &job {
                VoiceJob::Remove { room, identities } => service.remove(room, identities).await,
                VoiceJob::SpotlightRemove { room, identities, .. } => service.revoke_spotlight(room, identities).await,
                VoiceJob::Delete { room, .. } => service.delete_room(room).await,
            };
            if !ok {
                if let VoiceJob::SpotlightRemove { room, .. } = &job {
                    let office = room.strip_prefix("office-").and_then(|s| s.split_once("-spotlight-")).map(|(office, _)| office);
                    let event = if closing { "spotlight.close.failed" } else { "spotlight.revoke.failed" };
                    log("error", event, json!({"officeId":office}));
                } else {
                    log("error", "media.removal.failed", json!({}));
                }
            }
            (job, ok)
        });
    }
    pub fn pump(&mut self, room: &mut Room) {
        for job in room.world.voice_jobs() {
            if !self.service.configured() && matches!(&job, VoiceJob::Remove { .. } | VoiceJob::SpotlightRemove { .. }) {
                continue;
            }
            if self.waiting.len() >= MAX_QUEUED {
                log("error", "media.removal.backlog", json!({}));
                // The periodic audience check also evicts stale listeners.
                self.apply(room, Some((job, false)));
            } else {
                self.waiting.push_back(job);
            }
        }
        if self.waiting.is_empty() || self.active.len() >= MAX_ACTIVE {
            return;
        }
        let allowed = room.world.audiences();
        while self.active.len() < MAX_ACTIVE {
            let Some(mut job) = self.waiting.pop_front() else { break };
            if let VoiceJob::Remove { room, identities } = &mut job {
                if let Some(current) = allowed.get(room) {
                    identities.retain(|id| !current.contains(id));
                }
                if identities.is_empty() {
                    continue;
                }
            }
            self.launch(job, false);
        }
    }
    pub fn close(&mut self, room: &mut Room) {
        if self.service.configured() {
            self.waiting.extend(room.world.close_voice());
        }
    }
    pub async fn drain(&mut self) {
        self.drain_for(DRAIN_TIMEOUT).await;
    }
    async fn drain_for(&mut self, limit: std::time::Duration) {
        if tokio::time::timeout(limit, self.finish()).await.is_err() {
            self.active.abort_all();
            log("error", "media.removal.timed.out", json!({}));
        }
    }
    async fn finish(&mut self) {
        while let Some(job) = self.waiting.pop_front() {
            if self.active.len() >= MAX_ACTIVE {
                let _ = self.next().await;
            }
            self.launch(job, true);
        }
        while self.active.join_next().await.is_some() {}
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn failed_spotlight_stop_answers_its_original_line_and_never_a_replacement() {
        use office_server::protocol::decode_server;
        let (mut room, _records) = crate::room_tests::room();
        let (id, mut rx, _, line) = crate::room_tests::join(&mut room, "alice");
        let mut jobs = Jobs::new(crate::config::Settings::read(|_| None).unwrap().media);
        let failed =
            || Some((VoiceJob::SpotlightRemove { room: "old-spotlight".into(), identities: vec!["alice".into()], reply: Some((id.clone(), line)) }, false));
        jobs.apply(&mut room, failed());
        let errors =
            std::iter::from_fn(|| rx.packets.try_recv().ok()).filter_map(|p| decode_server(&p.bytes)).filter(|f| f["event"] == "spotlight-error").count();
        assert_eq!(errors, 1);
        let (_, mut replacement, _, _) = crate::room_tests::join(&mut room, "alice");
        jobs.apply(&mut room, failed());
        assert!(!std::iter::from_fn(|| replacement.packets.try_recv().ok()).filter_map(|p| decode_server(&p.bytes)).any(|f| f["event"] == "spotlight-error"));
    }
    #[tokio::test]
    async fn retirement_closes_every_line_even_while_livekit_stalls() {
        let (mut room, mut records) = crate::room_tests::room();
        let (_, alice, _, _) = crate::room_tests::join(&mut room, "alice");
        let (_, bob, _, _) = crate::room_tests::join(&mut room, "bob");
        let mut jobs = Jobs::new(crate::config::Settings::read(|_| None).unwrap().media);
        jobs.active.spawn(std::future::pending());
        let writer = tokio::spawn(async move { while records.recv().await.is_some() {} });
        let retire = async {
            super::super::dispose(room, crate::line::DELETED, writer).await;
            assert_eq!(*alice.close.borrow(), Some(crate::line::DELETED));
            assert_eq!(*bob.close.borrow(), Some(crate::line::DELETED));
        };
        tokio::join!(retire, jobs.drain_for(std::time::Duration::from_millis(30)));
        assert!(jobs.next().await.is_none());
        assert!(!jobs.active());
    }
}
