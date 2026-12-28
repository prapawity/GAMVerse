//! Temporary assignment barriers are independent of a room's actual lock
//! and admissions. A rollback removes just the barrier.
use super::World;
impl World {
    pub fn fence_generation(&self, zone: &str) -> u64 {
        self.access.generations.get(zone).copied().unwrap_or_default()
    }
    pub fn fence_active(&self, zone: &str) -> bool {
        self.access.fenced.contains(zone)
    }
    pub fn set_fence(&mut self, zones: &[String], now_ms: u64) {
        self.access.fenced = zones.iter().cloned().collect();
        self.access.overlay_dirty = true;
        for zone in zones {
            if self.access.zones.contains_key(zone) {
                self.access.next_fence = self.access.next_fence.saturating_add(1);
                self.access.generations.insert(zone.clone(), self.access.next_fence);
                self.rotate_voice(zone);
            }
        }
        self.private_reconcile(now_ms);
        self.refresh_voice(now_ms);
    }
    pub fn fence_ready(&self, zones: &[String]) -> Option<bool> {
        let mut ready = true;
        for zone in zones {
            if !self.access.zones.contains_key(zone) {
                continue;
            }
            match self.voice_state(zone) {
                "unavailable" => return Some(false),
                "rotating" => ready = false,
                _ => {}
            }
        }
        ready.then_some(true)
    }
}

impl super::FinishedMap {
    pub fn update_desk(&mut self, zone: &str, name: &str, owner: Option<String>) -> Option<()> {
        let (_, label) = self.zone_metadata.get_mut(zone).filter(|(kind, _)| kind == "private")?;
        *label = name.to_owned();
        self.zone_owners.insert(zone.into(), owner);
        Some(())
    }
}
impl World {
    pub fn desk_updated(&mut self, zone: &str, owner: Option<&str>, now: u64) {
        for (id, p) in &self.people {
            if p.zone_id.as_deref() == Some(zone) {
                self.directed.push((id.clone(), super::Notice::Zone(Some(zone.to_owned()), self.locked(zone))));
            }
        }
        if self.access.owner(zone, owner) {
            self.rotate_voice(zone);
        }
        self.private_reconcile(now);
        self.refresh_voice(now);
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;
    #[test]
    fn distant_journeys_and_follows_survive_assignment_and_rollback() {
        for event in ["auto-move", "follow-player"] {
            let mut w = crate::world::tests::world();
            w.searches.manual_worker();
            crate::world::tests::join(&mut w, "a", -20., 0.);
            crate::world::tests::join(&mut w, "b", -10., 0.);
            let payload = if event == "auto-move" { json!({"x":-9,"z":1}) } else { json!({"targetSessionId":"b"}) };
            w.event("a", event, &payload, 1);
            let finish = w.searches.start_job().unwrap();
            w.set_fence(&["meeting".to_owned()], 2);
            finish(&mut w.searches);
            w.tick(50);
            assert!(w.people["a"].travel.is_some());
            w.set_fence(&[], 60);
            assert!(w.people["a"].travel.is_some());
            assert!(w.take_directed().iter().all(|(_, f)| f["payload"]["status"] != "cancelled"));
        }
    }
}
