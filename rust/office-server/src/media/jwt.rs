//! HS256 signing through the already locked HMAC crate. The adapter bridges the
//! two digest versions already present in the workspace without another dependency.
use hmac::{KeyInit, Mac, SimpleHmac, digest};
use serde_json::{Value, json};
use sha2::{Digest as _, Sha256};

#[derive(Clone, Default)]
struct Sha256Adapter(Sha256);
impl digest::HashMarker for Sha256Adapter {}
impl digest::OutputSizeUser for Sha256Adapter {
    type OutputSize = digest::consts::U32;
}
impl digest::common::BlockSizeUser for Sha256Adapter {
    type BlockSize = digest::consts::U64;
}
impl digest::Update for Sha256Adapter {
    fn update(&mut self, data: &[u8]) {
        self.0.update(data);
    }
}
impl digest::FixedOutput for Sha256Adapter {
    fn finalize_into(self, out: &mut digest::Output<Self>) {
        out.copy_from_slice(&self.0.finalize());
    }
}
pub(super) fn base64url(bytes: &[u8]) -> String {
    const DIGITS: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    let mut encoded = String::with_capacity((bytes.len() * 4).div_ceil(3));
    for chunk in bytes.chunks(3) {
        let n = (u32::from(chunk[0]) << 16) | (u32::from(*chunk.get(1).unwrap_or(&0)) << 8) | u32::from(*chunk.get(2).unwrap_or(&0));
        for i in (0..chunk.len() + 1).rev() {
            let shift = (i + 3 - chunk.len()) * 6;
            encoded.push(DIGITS[((n >> shift) & 63) as usize] as char);
        }
    }
    encoded
}
pub(super) fn sign(key: &str, secret: &str, mut claims: Value, now_s: u64, ttl_s: u64) -> Result<String, &'static str> {
    claims["iss"] = json!(key);
    claims["nbf"] = json!(now_s);
    claims["exp"] = json!(now_s.saturating_add(ttl_s));
    let payload = serde_json::to_vec(&claims).map_err(|_| "Invalid media claims.")?;
    let signed = format!("{}.{}", base64url(br#"{"alg":"HS256"}"#), base64url(&payload));
    let mut mac = SimpleHmac::<Sha256Adapter>::new_from_slice(secret.as_bytes()).map_err(|_| "Invalid signing key.")?;
    mac.update(signed.as_bytes());
    Ok(format!("{signed}.{}", base64url(&mac.finalize().into_bytes())))
}
pub(super) fn spatial_claims(username: &str, identity: &str, room: &str, publish: bool) -> Value {
    json!({"name":username,"sub":identity,"video":{"roomJoin":true,"room":room,"canPublish":publish,
        "canPublishSources":if publish {vec!["microphone","camera","screen_share","screen_share_audio"]}else{vec![]},
        "canSubscribe":true,"canPublishData":false}})
}
pub(super) fn check_claims(identity: &str, room: &str) -> Value {
    let speak = identity == "speak";
    json!({"sub":identity,"roomConfig":{"name":"","maxParticipants":2,"emptyTimeout":60,"departureTimeout":5,"minPlayoutDelay":0,"maxPlayoutDelay":0,"syncStreams":false,"agents":[],"metadata":"","tags":{}},
        "video":{"roomJoin":true,"room":room,"canPublish":speak,"canPublishSources":if speak{vec!["microphone"]}else{vec![]},"canSubscribe":!speak,"canPublishData":false}})
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn base64url_unpadded_vectors() {
        for (input, expected) in [("", ""), ("f", "Zg"), ("fo", "Zm8"), ("foo", "Zm9v"), ("foob", "Zm9vYg"), ("foobar", "Zm9vYmFy")] {
            assert_eq!(base64url(input.as_bytes()), expected);
        }
        assert_eq!(base64url(&[255, 255, 255]), "____");
    }
    #[test]
    fn typescript_claims_and_signature() {
        let fixture: Value = serde_json::from_str(include_str!("../../tests/media-jwt.json")).unwrap();
        let media = crate::media::Media::new(&|key| match key {
            "LIVEKIT_URL" => Some("wss://media.fixture.test".into()),
            "LIVEKIT_API_KEY" => Some("fixture-key".into()),
            "LIVEKIT_API_SECRET" => Some("fixture-signing-secret-for-parity".into()),
            _ => None,
        })
        .unwrap();
        const ISSUED_S: u64 = 1_700_000_000;
        assert_eq!(fixture.as_array().unwrap().len(), 10);
        for case in fixture.as_array().unwrap() {
            let room = case["room"].as_str().unwrap();
            let identity = case["identity"].as_str().unwrap();
            let kind = case["kind"].as_str().unwrap();
            let token = if kind == "check" {
                media.check_at(room, ISSUED_S).unwrap()[identity].clone()
            } else {
                let grant = crate::media::Grant {
                    username: "alice".into(),
                    identity: identity.into(),
                    kind: kind.into(),
                    target_id: "meeting".into(),
                    conversation_id: "id".into(),
                    room_incarnation_id: "incarnation".into(),
                    generation: 0,
                    room_name: room.into(),
                    available: true,
                    members: vec![],
                };
                let result = media.token_at(&grant, case["publish"].as_bool().unwrap(), ISSUED_S).unwrap();
                assert_eq!(result["roomName"], room);
                result["token"].clone()
            };
            // Field order is deliberately independent. The corpus stores claims plus a
            // canonical signature over the Rust serialization, verified by Node crypto.
            let expected = &case["claims"];
            let mut actual =
                if kind == "check" { check_claims(identity, room) } else { spatial_claims("alice", identity, room, case["publish"].as_bool().unwrap()) };
            actual["iss"] = json!("fixture-key");
            actual["nbf"] = json!(ISSUED_S);
            actual["exp"] = json!(ISSUED_S + case["ttl"].as_u64().unwrap());
            assert_eq!(&actual, expected);
            assert_eq!(token, case["canonicalToken"]);
        }
    }
}
