//! In-flight room reservations must search the replacement map before acceptance.
use super::*;

impl World {
    pub(in crate::world) fn meet_map_changed(&mut self, next: &crate::world::FinishedMap, now: u64) {
        let keys: Vec<_> = self.meets.accepting.keys().cloned().collect();
        for key in keys {
            let Some(mut accepting) = self.meets.accepting.remove(&key) else { continue };
            accepting.jobs = None;
            accepting.rooms =
                accepting.rooms.iter().filter_map(|&i| self.map.zones.get(i)).filter_map(|old| next.zones.iter().position(|zone| zone.id == old.id)).collect();
            accepting.room = 0;
            accepting.stage = 0;
            accepting.ready = false;
            accepting.check_serial = 0;
            accepting.taken.clear();
            accepting.occupied_seats.clear();
            self.meets.accepting.insert(key.clone(), accepting);
            if self.meets.accepting.get(&key).is_some_and(|a| a.rooms.is_empty() || now >= a.deadline_ms) {
                self.meet_accept_fail(&key, "no-free-room");
            }
        }
        // A membership read for the old room candidates cannot authorize a
        // placement prepared from the replacement map.
        self.meets.checking = None;
    }
}
