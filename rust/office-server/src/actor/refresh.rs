//! Commit a complete prepared map, then send its matching revision and notices.
use super::{Room, assignment::Assignment, desks::Commands, map, now_ms, oneshot};
use crate::fences::Registry;
use serde_json::json;
const NO_PLACE: crate::line::End = (4014, "There is no free place to stand in this office.");

#[derive(Default)]
pub(super) struct Refresh {
    replies: Vec<oneshot::Sender<bool>>,
    retry_ms: Option<u64>,
}
impl Refresh {
    pub fn request(&mut self, reply: oneshot::Sender<bool>) {
        self.replies.retain(|r| !r.is_closed());
        if self.replies.len() < super::CONTROL_QUEUE {
            self.replies.push(reply);
        } else {
            let _ = reply.send(false);
        }
    }
    pub fn ready(&self, now: u64) -> bool {
        !self.replies.is_empty() || self.retry_ms.is_some_and(|at| now >= at)
    }
    pub fn start(&mut self) -> Vec<oneshot::Sender<bool>> {
        self.retry_ms = None;
        std::mem::take(&mut self.replies)
    }
    pub fn failed(&mut self, now: u64) {
        self.retry_ms = Some(now.saturating_add(super::RETRY_MS));
    }
    pub fn applied(&mut self) {
        self.retry_ms = None;
    }
}

pub(super) fn apply(room: &mut Room, update: map::Update, desks: &mut Commands, assignment: &mut Assignment, registry: &Registry) -> bool {
    let map::Update { public, delivery, prepared } = update;
    let impact = &delivery.impact;
    let now = now_ms();
    let removed = room.world.apply_map(prepared, impact.navigation, impact.geometry, impact.seats, now);
    let retired = room.world.take_retired_maps();
    let Some(removed) = removed else {
        tokio::task::spawn_blocking(move || drop((public, delivery, retired)));
        return false;
    };
    if impact.navigation {
        desks.map_changed(room);
    }
    let old = std::mem::replace(&mut room.map, public);
    tokio::task::spawn_blocking(move || drop((old, retired)));
    for id in removed {
        room.remove(&id, NO_PLACE);
    }
    let version = room.map.versions.desks();
    registry.state().applied(room.office, version);
    // Journey cancellations, forced exits and stepping aside precede the map.
    // Updating an existing voice zone projects membership immediately.
    // Relocations caused by walls or props project it after map delivery.
    if impact.voice_changed {
        room.world.refresh_voice(now);
    }
    for (id, frame) in room.world.before_map(impact.voice_changed) {
        if let Some(line) = room.seats.get(&id).and_then(|s| s.line.as_ref()) {
            line.send(&frame);
        }
    }
    if impact.voice_changed {
        room.broadcast();
    }
    for seat in room.seats.values() {
        if let Some(line) = &seat.line {
            line.bytes(delivery.frame(&room.map, seat.by_http).clone());
        }
    }
    for (id, frame) in room.world.take_directed() {
        if let Some(line) = room.seats.get(&id).and_then(|s| s.line.as_ref()) {
            line.send(&frame);
        }
    }
    assignment.sync(room, registry, None);
    room.world.refresh_voice(now);
    room.broadcast();
    if !impact.affected.is_empty()
        && let Some(notice) = map::event("office-desks-changed", json!({"officeId":room.office.to_string(),"configVersion":version}))
    {
        for seat in room.seats.values() {
            if impact.affected.contains(&seat.user)
                && let Some(line) = &seat.line
            {
                line.bytes(notice.clone());
            }
        }
    }
    true
}

#[cfg(test)]
mod tests;
