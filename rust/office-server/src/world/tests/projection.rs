//! A separate JSON view of the authoritative world and a receiving slot table.
//! Neither uses the fast encoder's masks, publication identities or slot allocator.
use super::{join, world};
use crate::{
    protocol::{DETAIL, FIELD_STRING_BYTES, decode_server, encode_server},
    world::{Projection, World, person::Person},
};
use office_rules::js_math::hypot;
use rand::{Rng, SeedableRng, rngs::StdRng};
use serde_json::{Value, json};
use std::collections::BTreeMap;

fn allowed(p: &Person, detailed: bool) -> Value {
    let profile = &p.profile;
    let mut fields = json!({
        "markerX":f64::from(p.marker.x),"markerZ":f64::from(p.marker.z),"markerRotation":f64::from(p.marker.rotation),
        "hasDetailedPosition":detailed,"worldVersion":p.world_version,"displayName":profile.display_name,"username":profile.username,
        "characterId":profile.character_id,"petId":p.signals.pet,"vehicleId":p.mount.vehicle.as_deref().unwrap_or_default(),
        "vehicleMode": if p.mount.vehicle.is_some() {"manual"} else {""}, "vehiclePropId":p.mount.prop.as_deref().unwrap_or_default(),
        "sittingPropId":p.sitting.as_deref().unwrap_or_default(),
        "dancing":p.signals.dancing,"handRaised":p.signals.hand_raised,"weaponId":p.signals.weapon,"status":profile.status,"presence":p.presence,
        "microphoneEnabled":p.media[0],"cameraEnabled":p.media[1],"screenShareEnabled":p.media[2],"isMaintainer":profile.is_maintainer,
        "customStatusText":profile.custom_status_text,"customStatusEmoji":profile.custom_status_emoji,
        "customStatusExpiresAtMs":profile.custom_status_expires_at_ms,"rollingChair":false,"gestureId":p.signals.gesture,
        "gestureStartedAtMs":p.signals.gesture_started_ms,"handThingId":p.signals.thing,"ridingHorse":p.riding_horse
    });
    if detailed {
        fields["x"] = json!(f64::from(p.position.x as f32));
        fields["z"] = json!(f64::from(p.position.z as f32));
        fields["rotation"] = json!(f64::from(p.rotation as f32));
        fields["lastMoveSeq"] = json!(p.last_move_seq);
        fields["vehiclePropX"] = json!(f64::from(p.vehicle.x));
        fields["vehiclePropZ"] = json!(f64::from(p.vehicle.z));
        fields["vehiclePropRotation"] = json!(f64::from(p.vehicle.rotation));
    }
    fields
}

type View = BTreeMap<String, Value>;

#[derive(Default)]
struct Observer {
    projection: Projection,
    slots: BTreeMap<u64, String>,
    received: View,
}

impl Observer {
    fn expected(&self, w: &World, id: &str) -> View {
        let from = w.people[id].position;
        w.people
            .iter()
            .map(|(session, p)| {
                let radius = if self.received.get(session).is_some_and(|v| v["hasDetailedPosition"] == true) { 100.5 } else { 100. };
                let detailed = hypot(from.x - p.position.x, from.z - p.position.z) <= radius;
                (session.clone(), allowed(p, detailed))
            })
            .collect()
    }

    fn receive(&mut self, bytes: Option<Vec<u8>>, expected: View) {
        let Some(bytes) = bytes else {
            assert_eq!(self.received, expected);
            return;
        };
        let frame = decode_server(&bytes).expect("strict JSON reference decoder");
        assert_eq!(encode_server(&frame).unwrap(), bytes);
        assert_eq!(frame["type"], if self.received.is_empty() { "full" } else { "patch" });
        for change in frame["changes"].as_array().unwrap() {
            let slot = change["slot"].as_u64().unwrap();
            match change["op"].as_str().unwrap() {
                "remove" => {
                    let id = self.slots.remove(&slot).unwrap();
                    assert!(self.received.remove(&id).is_some());
                    continue;
                }
                "add" => {
                    let id = change["sessionId"].as_str().unwrap().to_owned();
                    assert!(self.slots.insert(slot, id.clone()).is_none());
                    assert!(self.received.insert(id, json!({})).is_none());
                }
                "update" => {}
                _ => unreachable!(),
            }
            let id = &self.slots[&slot];
            let patch = change["fields"].as_object().unwrap();
            if expected[id]["hasDetailedPosition"] == false {
                // Check the actual wire fields before clearing stale private state.
                for key in DETAIL {
                    assert!(!patch.contains_key(key), "private {key} reached marker {id}");
                }
            }
            let fields = self.received.get_mut(id).unwrap().as_object_mut().unwrap();
            if patch.get("hasDetailedPosition") == Some(&Value::Bool(false)) {
                for key in DETAIL {
                    fields.remove(key);
                }
            }
            fields.extend(patch.clone());
        }
        assert_eq!(self.received, expected);
    }
}

#[test]
fn randomized_publications_rebuild_every_observers_allowed_image() {
    let mut rng = StdRng::seed_from_u64(752_140);
    let mut w = world();
    let mut clients = BTreeMap::new();
    for (id, x) in [("a", -110.), ("b", -11.), ("c", 0.), ("d", 100.)] {
        join(&mut w, id, x, 0.);
        clients.insert(id.to_owned(), Observer::default());
    }
    let mut locked_publications = 0;
    let mut upgrades = 0;
    let mut downgrades = 0;
    for step in 1..=250 {
        let now = step * 50;
        let id = clients.keys().nth(rng.random_range(0..clients.len())).unwrap().clone();
        match rng.random_range(0..17) {
            12 => {
                w.event(&id, "pet", &json!("animal-cat"), now);
            }
            13 => {
                w.event(&id, "weapon-equip", &json!("weapon-bow"), now);
            }
            14 => {
                w.event(&id, "hand-raise", &json!({"raised":step%2==0}), now);
            }
            15 => {
                w.event(&id, "gesture", &json!({"id":"wave"}), now);
                w.event(&id, "thing", &json!({"id":"coffee"}), now);
            }
            16 => {
                w.event(&id, "dance", &json!({"toggle":true}), now);
            }
            11 => {
                w.people.get_mut(&id).unwrap().world_version = rng.random();
            }
            0 if clients.len() < 10 => {
                let name = format!("joined-{step}");
                join(&mut w, &name, rng.random_range(-160.0..160.0), 1.);
                clients.insert(name, Observer::default());
            }
            1 if clients.len() > 3 => {
                w.remove(&id);
                clients.remove(&id);
            }
            2 => {
                w.away(&id);
            }
            3 => {
                let profile = json!({"role":"maintainer","status":"busy","customStatusText":format!("พัก {step}"),
                    "customStatusEmoji":"🥗","customStatusExpiresAtMs":now+500,"unused":"secret"});
                assert!(w.restore(&id, &profile));
                clients.insert(id, Observer::default()); // new line after return
            }
            4 => w.set_role(&id, "user"),
            6 => {
                let person = w.people.get_mut(&id).unwrap();
                person.riding_horse = !person.riding_horse;
            }
            7 => {
                let person = w.people.get_mut(&id).unwrap();
                person.sitting = rng.random_bool(0.75).then(|| format!("bench-{step}::seat:1").into());
            }
            8 | 9 => {
                let person = w.people.get_mut(&id).unwrap();
                person.mount.prop = rng.random_bool(0.8).then(|| format!("parked-{step}").into());
                person.mount.vehicle = person.mount.prop.as_ref().filter(|_| rng.random_bool(0.6)).map(|_| "mount-elk".into());
                person.vehicle = super::Pose::new(person.position, rng.random_range(-3.0..3.0));
            }
            10 => {
                let media: [bool; 3] = rng.random();
                w.people.get_mut(&id).unwrap().media = media;
            }
            5 => {
                // Vary interest independently of movement, including stationary targets.
                w.people.get_mut(&id).unwrap().position.x = rng.random_range(-200.0..200.0);
            }
            _ => {}
        }
        for id in clients.keys() {
            if rng.random_bool(0.6) {
                let yaw = rng.random_range(-3.0_f64..3.);
                w.event(id, "input", &json!({"x":yaw.cos(),"z":yaw.sin(),"moveSeq":step,"sprint":step%2==0}), now);
            }
        }
        if step % 12 == 1
            && let Some(person) = w.people.values_mut().find(|p| p.online())
        {
            person.position = office_rules::Position { x: 12., z: 0. };
        }
        w.expire_status(now);
        w.tick(now);
        if step % 6 == 1 && w.people.values().any(|p| p.online() && p.zone_id.as_deref() == Some("meeting")) {
            let zone = w.access.zones.get_mut("meeting").unwrap();
            zone.locked = !zone.locked;
            zone.admissions.clear();
            w.private_reconcile(now);
            locked_publications += usize::from(w.locked("meeting"));
        }
        let mut expected = BTreeMap::new();
        for (id, client) in &clients {
            // Some observers keep their older image across movement and roster changes.
            if step < 250 && !client.received.is_empty() && rng.random_bool(0.2) {
                continue;
            }
            let next = client.expected(&w, id);
            for (key, person) in &next {
                if let Some(prior) = client.received.get(key) {
                    upgrades += usize::from(prior["hasDetailedPosition"] == false && person["hasDetailedPosition"] == true);
                    downgrades += usize::from(prior["hasDetailedPosition"] == true && person["hasDetailedPosition"] == false);
                }
            }
            expected.insert(id.clone(), next);
        }
        let mut snapshot = w.capture();
        for (id, next) in expected {
            let client = clients.get_mut(&id).unwrap();
            let bytes = client.projection.frame(&mut snapshot, &id).unwrap();
            client.receive(bytes, next);
        }
    }
    assert!(locked_publications > 0 && upgrades > 0 && downgrades > 0);
}

#[test]
fn return_starts_fresh_even_inside_the_exit_margin() {
    let mut w = world();
    join(&mut w, "a", 0., 0.);
    join(&mut w, "b", 100., 0.);
    let mut client = Observer::default();
    for x in [100., 100.25] {
        w.people.get_mut("b").unwrap().position.x = x;
        let expected = client.expected(&w, "a");
        assert_eq!(expected["b"]["hasDetailedPosition"], true);
        let frame = client.projection.frame(&mut w.capture(), "a").unwrap();
        client.receive(frame, expected);
    }
    w.away("a");
    assert!(w.restore("a", &json!({"role":"user"})));
    let mut returned = Observer::default();
    let expected = returned.expected(&w, "a");
    assert_eq!(expected["b"]["hasDetailedPosition"], false);
    let frame = returned.projection.frame(&mut w.capture(), "a").unwrap();
    returned.receive(frame, expected);
    w.event("b", "input", &json!({"x":1,"z":0,"moveSeq":u32::MAX}), 10);
    assert!(returned.projection.frame(&mut w.capture(), "a").unwrap().is_none());
}

#[test]
fn invalid_profiles_and_session_ids_never_enter_the_published_state() {
    let mut w = world();
    let limit = "é".repeat(FIELD_STRING_BYTES / 2);
    let too_long = format!("{limit}x");
    assert!(!w.join("", None, &json!({}), &Value::Null, 0));
    assert!(!w.join(&"a".repeat(129), None, &json!({}), &Value::Null, 0));
    for key in ["username", "nickname", "characterId", "status", "customStatusText", "customStatusEmoji"] {
        assert!(!w.join("a", None, &json!({(key):too_long}), &Value::Null, 0));
    }
    assert!(w.join("a", None, &json!({"username":"a","status":limit}), &Value::Null, 0));
    assert!(!w.restore("a", &json!({"status":"changed","customStatusText":too_long})));
    assert!(!w.restore("a", &json!({"customStatusExpiresAtMs":null})));
    let mut client = Observer::default();
    let expected = client.expected(&w, "a");
    assert_eq!(expected["a"]["status"], limit);
    let frame = client.projection.frame(&mut w.capture(), "a").unwrap();
    client.receive(frame, expected);
}

#[test]
fn each_visibility_pair_is_encoded_once_and_stationary_people_are_skipped() {
    let mut w = world();
    let mut observers = Vec::new();
    for (id, x) in [("a", -10.), ("b", -11.), ("c", 150.), ("d", 152.)] {
        join(&mut w, id, x, 0.);
        observers.push((id, Projection::default()));
    }
    let mut snapshot = w.capture();
    for (id, view) in &mut observers {
        assert!(view.frame(&mut snapshot, id).unwrap().is_some());
    }
    assert_eq!(snapshot.encoded_pairs("a"), 2); // shared marker and detail adds
    w.event("a", "input", &json!({"x":1,"z":0,"moveSeq":1}), 0);
    w.tick(50);
    let mut snapshot = w.capture();
    for (id, view) in &mut observers {
        assert!(view.frame(&mut snapshot, id).unwrap().is_some());
    }
    assert_eq!(snapshot.encoded_pairs("a"), 2); // marker and detail updates
    assert_eq!(snapshot.encoded_pairs("b"), 0);
    w.tick(100);
    let mut snapshot = w.capture();
    for (id, view) in &mut observers {
        assert_eq!(view.frame(&mut snapshot, id).unwrap().is_some(), matches!(*id, "a" | "b"));
    }
    assert_eq!(snapshot.encoded_pairs("a"), 2); // empty marker delta is shared too
}

#[test]
fn individually_valid_profiles_cannot_overflow_a_frame() {
    let mut w = world();
    let large = "a".repeat(FIELD_STRING_BYTES);
    let profile = json!({"username":large,"nickname":large,"characterId":large,"status":large,
        "customStatusText":large,"customStatusEmoji":large});
    for i in 0..=crate::protocol::SERVER_FRAME_BYTES / (6 * FIELD_STRING_BYTES) {
        assert!(w.join(&i.to_string(), None, &profile, &json!({"lastPosition":{"x":i,"z":20}}), 0));
    }
    assert!(Projection::default().frame(&mut w.capture(), "0").is_err());
}
