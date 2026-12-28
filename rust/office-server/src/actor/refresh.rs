//! Commit a complete prepared map, then send its matching revision and notices.
use super::{Room, assignment::Assignment, desks::Commands, map, now_ms, oneshot};
use crate::fences::Registry;
use serde_json::json;
const NO_PLACE: crate::line::End = (4014, "There is no free place to stand in this office.");

// Keep the completed export and access read. While workers compute fresh poses
// the actor still ticks and observes revocations. Only the last attempt runs
// inline, in the very turn which commits the result.
const MAX_REPLANS: usize = 2;
// The first plan is inside the read budget. A refresh can then take two
// worker attempts and the final synchronous turn, plus scheduling time.
pub(crate) const REFRESH_TIMEOUT: std::time::Duration = std::time::Duration::from_millis(
    (crate::config::QUERY_TIMEOUT.as_millis() + (MAX_REPLANS as u128 + 1) * office_server::world::PreparedMap::PLAN_TIMEOUT.as_millis() + 1000) as u64,
);
#[derive(Default)]
pub(super) struct Replans(usize);
impl Replans {
    pub fn retry(&mut self, room: &Room, update: &mut map::Update) -> bool {
        if !update.needs_plan() || !update.prepared.complete() || update.prepared.ready_to_apply(&room.world) || self.0 >= MAX_REPLANS {
            return false;
        }
        self.0 += 1;
        true
    }
    pub fn apply(self, room: &mut Room, mut update: map::Update, desks: &mut Commands, assignment: &mut Assignment, registry: &Registry) -> bool {
        if self.0 < MAX_REPLANS || !update.prepared.complete() || update.prepared.ready_to_apply(&room.world) {
            return apply(room, update, desks, assignment, registry);
        }
        let started = std::time::Instant::now();
        update.prepared = update.prepared.plan(room.world.map_occupants());
        let applied = apply(room, update, desks, assignment, registry);
        crate::log(
            "info",
            "office.map.inline-plan",
            json!({"roomId":room.id, "officeId":room.office.to_string(), "replans":self.0,
            "durationMs":started.elapsed().as_secs_f64()*1000., "applied":applied}),
        );
        applied
    }
}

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
    let relocated = prepared.relocated();
    let removed = room.world.apply_map(prepared, impact.navigation, impact.geometry, impact.seats, now);
    let retired = room.world.take_retired_maps();
    let Some(removed) = removed else {
        tokio::task::spawn_blocking(move || drop((public, delivery, retired)));
        return false;
    };
    office_server::counters::MAP_APPLIES.add(1);
    if delivery.patch.is_some() {
        office_server::counters::MAP_PATCHES.add(1);
    }
    crate::log(
        "info",
        "office.map.applied",
        json!({
            "officeId":room.office.to_string(),"roomId":room.id,"worldGeometryChanged":impact.geometry,
            "navigationChanged":impact.navigation,"seatsChanged":impact.seats,"changedPropCount":impact.changed_props,
            "worldVersion":room.world.world_version(),"playerCount":room.seats.len(),"relocatedPlayers":relocated
        }),
    );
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
