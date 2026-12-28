use super::{INPUT_TIMEOUT_MS, Notice, Pose, TICK_INTERVAL_MS, World};
use office_rules::{
    facing::facing,
    js_math::hypot,
    movement::{Intent, move_player, move_player_with_collision},
    zones::zone_at,
};
const MARKER_INTERVAL_MS: u64 = 1_000;
const GHOST_HINT_COOLDOWN_MS: u64 = 3_500;
const BLOCKED_DISTANCE_M: f64 = 0.01;
impl World {
    pub fn tick(&mut self, now_ms: u64) {
        self.recover_blocked(now_ms);
        for p in self.people.values_mut() {
            p.moving = false;
        }
        self.advance_travel(now_ms);
        for (id, person) in &mut self.people {
            if !person.online() {
                continue;
            }
            if let Some(input) = person.input {
                let intent = if now_ms.saturating_sub(input.at_ms) > INPUT_TIMEOUT_MS { Intent::default() } else { input.intent };
                let driving = person.mount.driving();
                let rules = self.vehicles.rules(&self.map, person.mount.driver(), person.ghost, input.sprint);
                if intent.x != 0. || intent.z != 0. {
                    person.sitting = None;
                    person.moving = true;
                }
                let (next, blocked) = move_player_with_collision(person.position, intent, TICK_INTERVAL_MS as f64 / 1000.0, &rules);
                if !person.ghost
                    && !driving
                    && (blocked || !self.map.ghost_is_subset)
                    && (intent.x != 0.0 || intent.z != 0.0)
                    && person.last_hint_ms.is_none_or(|at| now_ms.saturating_sub(at) >= GHOST_HINT_COOLDOWN_MS)
                {
                    let free = move_player(person.position, intent, TICK_INTERVAL_MS as f64 / 1000.0, &self.map.rules(true, input.sprint));
                    if hypot(free.x - next.x, free.z - next.z) > BLOCKED_DISTANCE_M {
                        person.last_hint_ms = Some(now_ms);
                        self.directed.push((id.clone(), Notice::GhostHint));
                    }
                }
                let rotation = facing(intent, person.sitting.is_some(), driving, person.rotation);
                person.position = next;
                person.rotation = rotation;
            }
            let next_zone = zone_at(person.position, &self.map.zones, person.zone_id.as_deref()).map(|z| z.id.as_str());
            if next_zone != person.zone_id.as_deref() {
                person.zone_id = next_zone.map(str::to_owned);
                self.directed.push((id.clone(), Notice::Zone(person.zone_id.clone())));
            }
            if now_ms >= self.next_marker_ms {
                person.marker = Pose::new(person.position, person.rotation);
            }
        }
        self.scan_offers(now_ms);
        self.vehicles.finish_tick(&self.map, self.people.values_mut());
        if now_ms >= self.next_marker_ms {
            self.next_marker_ms = now_ms.saturating_add(MARKER_INTERVAL_MS);
        }
    }
}
