use super::*;
use rand::{Rng, SeedableRng};
use serde_json::json;

fn corpus() -> Value {
    serde_json::from_str(include_str!("../../../office-protocol.json")).expect("checked-in corpus JSON")
}
fn bytes(example: &Value) -> Vec<u8> {
    hex::decode(example["hex"].as_str().expect("golden hex")).expect("golden hex bytes")
}

fn equivalent(a: &Value, b: &Value) -> bool {
    match (a, b) {
        (Value::Number(a), Value::Number(b)) => a.as_f64() == b.as_f64(),
        (Value::Array(a), Value::Array(b)) => a.len() == b.len() && a.iter().zip(b).all(|(a, b)| equivalent(a, b)),
        (Value::Object(a), Value::Object(b)) => a.len() == b.len() && a.iter().all(|(key, a)| b.get(key).is_some_and(|b| equivalent(a, b))),
        _ => a == b,
    }
}

#[test]
fn every_golden_example_is_decoded_and_accepted_examples_reencode() {
    let corpus = corpus();
    let examples = corpus["examples"].as_array().expect("golden examples");
    assert_eq!(examples.len(), 132);
    for example in examples {
        let client = example["direction"] == "client";
        let bytes = bytes(example);
        let actual = if client { decode_client(&bytes) } else { decode_server(&bytes) };
        if example["decoded"].is_null() {
            assert!(actual.is_none(), "refused example {}", example["name"]);
            continue;
        }
        assert!(actual.as_ref().is_some_and(|v| equivalent(v, &example["decoded"])), "{} {}", example["direction"], example["name"]);
        let frame = actual.expect("accepted example");
        let encoded = if client { encode_client(&frame) } else { encode_server(&frame) }.expect("accepted encode");
        assert_eq!(if client { decode_client(&encoded) } else { decode_server(&encoded) }, Some(frame));
        if bytes[1] != 1 {
            assert_eq!(encoded, bytes, "binary wire bytes {}", example["name"]);
        }
    }
}

#[test]
fn random_mutations_of_all_golden_frames_are_local_and_never_panic() {
    let corpus = corpus();
    let mut rng = rand::rngs::StdRng::seed_from_u64(0x71_2026);
    for example in corpus["examples"].as_array().expect("examples") {
        let original = bytes(example);
        for _ in 0..32 {
            let mut mutated = original.clone();
            match rng.random_range(0..4) {
                0 => {
                    let size = rng.random_range(0..=mutated.len());
                    mutated.truncate(size);
                }
                1 => {
                    if !mutated.is_empty() {
                        let at = rng.random_range(0..mutated.len());
                        mutated[at] = rng.random();
                    }
                }
                2 => {
                    let at = rng.random_range(0..=mutated.len());
                    mutated.insert(at, rng.random());
                }
                _ => mutated.extend([rng.random::<u8>(), rng.random::<u8>()]),
            }
            // A mutation can remain valid. Exercise the matching encoder too.
            if let Some(frame) = decode_client(&mutated) {
                let _ = encode_client(&frame);
            }
            if let Some(frame) = decode_server(&mutated) {
                let _ = encode_server(&frame);
            }
        }
    }
}

#[test]
fn all_input_flag_combinations_keep_binary64_and_validate_sequences() {
    for sprint in [None, Some(false), Some(true)] {
        for sequence in [None, Some(1), Some(u32::MAX)] {
            for yaw in [None, Some(-1.000_000_000_000_003)] {
                let mut payload = json!({"x":0.333_333_333_333_333_3,"z":-1});
                if let Some(value) = sprint {
                    payload["sprint"] = json!(value);
                }
                if let Some(value) = sequence {
                    payload["moveSeq"] = json!(value);
                }
                if let Some(value) = yaw {
                    payload["facingYaw"] = json!(value);
                }
                let frame = json!({"type":"event","event":"input","payload":payload});
                assert!(decode_client(&encode_client(&frame).expect("input encode")).is_some_and(|v| equivalent(&v, &frame)));
            }
        }
    }
    for value in [0.0, -1.0, 1.5, 4_294_967_296.0] {
        assert!(encode_client(&json!({"type":"event","event":"input","payload":{"x":0,"z":0,"moveSeq":value}})).is_none());
    }
    assert!(decode_client(&[1, 4, 2]).is_none());
}

#[test]
fn state_rounding_field_masks_and_hidden_position_invariants() {
    let frame = json!({"type":"patch","changes":[{"op":"update","slot":1023,"fields":{"x":1.0/3.0,"worldVersion":255,"gestureStartedAtMs":1700000000000.5}}]});
    let encoded = encode_server(&frame).expect("patch encode");
    let decoded = decode_server(&encoded).expect("patch decode");
    assert_eq!(decoded["changes"][0]["fields"]["x"], json!((1.0f64 / 3.0) as f32 as f64));
    assert_eq!(decoded["changes"][0]["fields"]["gestureStartedAtMs"], frame["changes"][0]["fields"]["gestureStartedAtMs"]);
    for fields in [
        json!({}),
        json!({"hasDetailedPosition":false,"x":1}),
        json!({"hasDetailedPosition":true,"x":1}),
        json!({"worldVersion":256}),
        json!({"lastMoveSeq":-1}),
        json!({"unknown":1}),
    ] {
        assert!(encode_server(&json!({"type":"patch","changes":[{"op":"update","slot":0,"fields":fields}]})).is_none());
    }
    for frame in [
        json!({"type":"full","changes":[]}),
        json!({"type":"patch","changes":[{"op":"remove","slot":1024}]}),
        json!({"type":"patch","changes":[{"op":"update","slot":0,"fields":{"x":1}},{"op":"remove","slot":1}]}),
    ] {
        assert!(encode_server(&frame).is_none());
    }
}

#[test]
fn unknown_private_and_extra_fields_are_refused_and_profile_events_are_validated() {
    for frame in [
        json!({"type":"ping","cookie":"secret"}),
        json!({"type":"event","event":"jump","payload":{}}),
        json!({"type":"event","event":"ghost-mode","payload":{"enabled":true,"username":"other"}}),
        json!({"type":"event","event":"chat","payload":{"scope":"dm","text":"hello"}}),
    ] {
        assert!(encode_client(&frame).is_none());
        let mut bytes = vec![1, 1];
        bytes.extend(serde_json::to_vec(&frame).expect("JSON"));
        assert!(decode_client(&bytes).is_none());
    }
    let bad_depth = format!("{{\"type\":\"event\",\"event\":\"office-map\",\"payload\":{{\"config\":{}}}}}", "[".repeat(33) + "null" + &"]".repeat(33));
    let mut bytes = vec![1, 1];
    bytes.extend(bad_depth.as_bytes());
    assert!(decode_server(&bytes).is_none());
    assert!(encode_client(&json!({"type":"event","event":"jump","payload":true})).is_some());
    assert!(encode_client(&json!({"type":"event","event":"auto-move-to-restroom","payload":{"requestId":"request_1"}})).is_some());
}
