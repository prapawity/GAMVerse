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
        self.spotlight_tick(self.talk.epoch_ms.saturating_add(now_ms));
        self.expire_signals(now_ms);
        self.private_reconcile(now_ms);
        if self.people.is_empty() {
            crate::counters::EMPTY.add(1);
            return;
        }
        self.recover_blocked(now_ms);
        for p in self.people.values_mut() {
            p.moving = false;
        }
        self.advance_travel(now_ms);
        for (id, person) in &mut self.people {
            if !person.online() {
                continue;
            }
            let input = person.input.filter(|input| {
                let stopped = now_ms.saturating_sub(input.at_ms) > INPUT_TIMEOUT_MS;
                let intent = if stopped { Intent::default() } else { input.intent };
                let skip = intent.x == 0.
                    && intent.z == 0.
                    && person.travel.is_none()
                    && !person.mount.driving()
                    && (person.sitting.is_some() || person.riding_horse || now_ms < person.next_offer_ms)
                    && person.rotation == facing(intent, person.sitting.is_some(), false, person.rotation);
                if skip {
                    crate::counters::STATIONARY.add(1);
                }
                !skip
            });
            if let Some(input) = input {
                let intent = if now_ms.saturating_sub(input.at_ms) > INPUT_TIMEOUT_MS { Intent::default() } else { input.intent };
                let driving = person.mount.driving();
                let rules = self.vehicles.rules(&self.map, person.mount.driver(), person.ghost, input.sprint);
                if intent.x != 0. || intent.z != 0. {
                    person.sitting = None;
                    person.moving = true;
                }
                let (mut next, blocked) = move_player_with_collision(person.position, intent, TICK_INTERVAL_MS as f64 / 1000.0, &rules);
                // Manual movement checks entry by the avatar centre, as the
                // reference does. Existing occupants can always walk out.
                let destination = zone_at(next, &self.map.zones, None);
                let denied = destination.is_some_and(|zone| {
                    person.zone_id.as_deref() != Some(zone.id.as_str())
                        && self.access.zones.get(&zone.id).is_some_and(|z| !z.can_enter(id, person, self.access.now_ms))
                });
                if denied {
                    next = person.position;
                } else if !person.ghost
                    && !driving
                    && (blocked || !self.map.ghost_is_subset)
                    && (intent.x != 0.0 || intent.z != 0.0)
                    && person.last_hint_ms.is_none_or(|at| now_ms.saturating_sub(at) >= GHOST_HINT_COOLDOWN_MS)
                {
                    let free = move_player(person.position, intent, TICK_INTERVAL_MS as f64 / 1000.0, &self.map.rules(true, input.sprint));
                    let free_denied = zone_at(free, &self.map.zones, None).is_some_and(|zone| {
                        person.zone_id.as_deref() != Some(zone.id.as_str())
                            && self.access.zones.get(&zone.id).is_some_and(|z| !z.can_enter(id, person, self.access.now_ms))
                    });
                    if !free_denied && hypot(free.x - next.x, free.z - next.z) > BLOCKED_DISTANCE_M {
                        person.last_hint_ms = Some(now_ms);
                        self.directed.push((id.clone(), Notice::GhostHint));
                    }
                }
                let rotation = facing(intent, person.sitting.is_some(), driving, person.rotation);
                if next != person.position {
                    person.signals.clear_walking_gesture();
                }
                person.position = next;
                person.rotation = rotation;
            }
            // MediaZones uses current containment, so voice ends as soon as the centre leaves.
            let next_zone = zone_at(person.position, &self.map.zones, None).map(|z| z.id.as_str());
            if next_zone != person.zone_id.as_deref() {
                person.zone_id = next_zone.map(str::to_owned);
                self.directed.push((
                    id.clone(),
                    Notice::Zone(
                        person.zone_id.clone(),
                        person.zone_id.as_ref().is_some_and(|id| self.access.fenced.contains(id) || self.access.zones.get(id).is_some_and(|z| z.locked)),
                    ),
                ));
            }
            if now_ms >= self.next_marker_ms {
                person.marker = Pose::new(person.position, person.rotation);
            }
        }
        self.private_reconcile(now_ms);
        self.scan_offers(now_ms);
        self.vehicles.finish_tick(&self.map, self.people.values_mut());
        if now_ms >= self.next_marker_ms {
            self.next_marker_ms = now_ms.saturating_add(MARKER_INTERVAL_MS);
        }
    }
}
