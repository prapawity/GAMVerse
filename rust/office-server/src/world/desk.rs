//! The storage result is rechecked against the current room before starting a desk walk.
use super::{World, journeys::Aim};
use serde_json::Value;
impl World {
    pub fn set_editor(&mut self, editor: Option<&str>) {
        for (id, person) in &mut self.people {
            person.editing = editor == Some(id.as_str());
        }
    }

    pub(super) fn cancel_desk_map(&mut self, id: &str) {
        let Some(person) = self.people.get_mut(id) else { return };
        let Some(super::travel::Travel::Journey(journey)) = person.travel.take() else { return };
        person.riding_horse = false;
        self.tell(id, super::Notice::DeskCancelled(journey.request_id));
    }

    pub fn desk_admit(&mut self, id: &str, payload: &Value, now: u64) -> bool {
        let admitted = self.people.get_mut(id).is_some_and(|p| p.available() && p.teleport_limiter.admit(now));
        if admitted {
            self.navigation(id, "return-to-desk", payload);
            if let Some(travel) = self.people.get_mut(id).and_then(|p| p.travel.as_mut()) {
                match travel {
                    super::travel::Travel::Journey(journey) => journey.invalidate_search(now),
                    super::travel::Travel::Follow(follow) => follow.invalidate_search(now),
                }
            }
        }
        admitted
    }
    pub fn begin_desk(&mut self, id: &str, zone: &str, x: f64, z: f64, request: Option<String>, now: u64) -> bool {
        let Some(person) = self.target(id) else { return false };
        let valid = self.map.zones.iter().any(|entry| entry.id == zone && entry.x == x && entry.z == z)
            && self.map.zone_metadata.get(zone).is_some_and(|(kind, _)| kind == "private")
            && self.map.zone_owners.get(zone).and_then(|owner| owner.as_deref()) == Some(person.profile.username.as_str())
            && self.room_may_enter(id, zone);
        if !valid {
            return false;
        }
        self.begin_journey(id, Aim::Desk(zone.to_owned()), request, now);
        true
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::world::{FinishedMap, travel::Travel};
    use serde_json::json;
    fn world() -> World {
        let mut map: Value = serde_json::from_str(include_str!("../../tests/finished-map.json")).unwrap();
        map["zones"] = json!([{"id":"desk","kind":"private","name":"Desk","ownerUsername":"alice","x":0,"z":10,"width":8,"depth":8}]);
        let mut world = World::for_office(FinishedMap::parse(&map).unwrap(), "office".into(), 1000);
        assert!(world.join("alice", None, &json!({"username":"alice","role":"user"}), &json!({"lastPosition":{"x":-6,"z":10}}), 0));
        world
    }
    #[test]
    fn desk_destination_must_match_current_owner_geometry_and_access() {
        let mut world = world();
        assert!(!world.begin_desk("alice", "missing", 0., 10., None, 1));
        assert!(!world.begin_desk("alice", "desk", 1., 10., None, 1));
        assert!(world.begin_desk("alice", "desk", 0., 10., Some("press".into()), 1));
        assert!(matches!(world.people["alice"].travel, Some(Travel::Journey(_))));
        world.private_owners(&std::collections::BTreeMap::from([("desk".into(), "bob".into())]), 2);
        // The finished map's owner and the live access owner must agree after a map refresh.
        let map = std::sync::Arc::make_mut(&mut world.map);
        map.zone_owners.insert("desk".into(), Some("bob".into()));
        assert!(!world.begin_desk("alice", "desk", 0., 10., None, 2));
    }
    #[test]
    fn a_map_cancellation_preserves_the_press_and_clears_the_mount() {
        let mut world = world();
        assert!(world.begin_desk("alice", "desk", 0., 10., Some("press".into()), 1));
        world.people.get_mut("alice").unwrap().riding_horse = true;
        world.cancel_desk_map("alice");
        assert!(world.people["alice"].travel.is_none());
        assert!(!world.people["alice"].riding_horse);
        let sent = world.take_directed();
        assert!(sent.iter().any(|(_, frame)| frame["payload"]
            == json!({"status":"cancelled","aim":"desk","message":"The office desk map changed. Choose your desk again.","requestId":"press"})));
    }
    #[test]
    fn a_refused_desk_press_does_not_invalidate_current_navigation() {
        let mut world = world();
        world.bind_voice("alice", "alice", 0);
        for _ in 0..8 {
            assert!(world.desk_admit("alice", &json!({}), 1));
        }
        let intent = world.intent_revision("alice");
        assert!(!world.desk_admit("alice", &json!({}), 1));
        assert_eq!(world.intent_revision("alice"), intent);
    }
    #[test]
    fn an_admitted_press_invalidates_old_route_work_during_the_lookup() {
        let mut world = world();
        world.searches.manual_worker();
        world.event("alice", "auto-move", &json!({"x":-2,"z":10}), 0);
        let finish = world.searches.start_job().unwrap();
        assert!(world.desk_admit("alice", &json!({}), 1));
        finish(&mut world.searches);
        world.tick(50);
        assert_eq!(world.position("alice"), Some((-6., 10.)));
    }
}
