//! Office protocol v1. JSON control envelopes and little-endian binary state/input.
mod complex;
mod control;
mod events;
pub(crate) use events::valid as valid_event;
mod state;
#[cfg(test)]
mod tests;

use serde_json::{Value, json};

pub const CLIENT_FRAME_BYTES: usize = 4_096;
pub const SERVER_FRAME_BYTES: usize = 4 * 1024 * 1024;
pub(crate) const FIELD_STRING_BYTES: usize = 4096;
pub(crate) const SESSION_ID_BYTES: usize = 128;
#[cfg(test)]
pub(crate) use state::DETAIL;

pub const MAX_PEOPLE: usize = 1_024;

pub fn decode_client(bytes: &[u8]) -> Option<Value> {
    decode(bytes, true)
}
pub fn decode_server(bytes: &[u8]) -> Option<Value> {
    decode(bytes, false)
}
pub fn encode_client(frame: &Value) -> Option<Vec<u8>> {
    encode(frame, true)
}
pub fn encode_server(frame: &Value) -> Option<Vec<u8>> {
    encode(frame, false)
}

fn decode(bytes: &[u8], client: bool) -> Option<Value> {
    if bytes.len() > if client { CLIENT_FRAME_BYTES } else { SERVER_FRAME_BYTES } || bytes.first() != Some(&1) {
        return None;
    }
    match *bytes.get(1)? {
        1 => {
            let value = serde_json::from_slice(bytes.get(2..)?).ok()?;
            control::valid(&value, client).then_some(value)
        }
        4 if client => read_input(bytes),
        2 | 3 if !client => state::decode(bytes),
        _ => None,
    }
}
fn encode(frame: &Value, client: bool) -> Option<Vec<u8>> {
    if client && frame["type"] == "event" && frame["event"] == "input" {
        return write_input(&frame["payload"]);
    }
    if !client && matches!(frame["type"].as_str(), Some("full" | "patch")) {
        return state::encode(frame);
    }
    if !control::valid(frame, client) {
        return None;
    }
    let mut bytes = vec![1, 1];
    bytes.extend(serde_json::to_vec(frame).ok()?);
    (bytes.len() <= if client { CLIENT_FRAME_BYTES } else { SERVER_FRAME_BYTES }).then_some(bytes)
}
fn read_input(bytes: &[u8]) -> Option<Value> {
    let flags = *bytes.get(2)?;
    let length = 19 + usize::from(flags & 4 != 0) * 4 + usize::from(flags & 8 != 0) * 8;
    if flags > 15 || flags & 2 != 0 && flags & 1 == 0 || bytes.len() != length {
        return None;
    }
    let x = f64::from_le_bytes(bytes.get(3..11)?.try_into().ok()?);
    let z = f64::from_le_bytes(bytes.get(11..19)?.try_into().ok()?);
    if !x.is_finite() || !z.is_finite() {
        return None;
    }
    let mut payload = json!({"x":x,"z":z});
    if flags & 1 != 0 {
        payload["sprint"] = json!(flags & 2 != 0);
    }
    if flags & 4 != 0 {
        payload["moveSeq"] = json!(u32::from_le_bytes(bytes.get(19..23)?.try_into().ok()?));
    }
    if flags & 8 != 0 {
        let yaw = f64::from_le_bytes(bytes.get(length - 8..)?.try_into().ok()?);
        if !yaw.is_finite() {
            return None;
        }
        payload["facingYaw"] = json!(yaw);
    }
    events::input(&payload).then(|| json!({"type":"event","event":"input","payload":payload}))
}
fn write_input(payload: &Value) -> Option<Vec<u8>> {
    if !events::input(payload) {
        return None;
    }
    let flags = u8::from(payload.get("sprint").is_some())
        | (u8::from(payload["sprint"] == true) << 1)
        | (u8::from(payload.get("moveSeq").is_some()) << 2)
        | (u8::from(payload.get("facingYaw").is_some()) << 3);
    let mut out = vec![1, 4, flags];
    out.extend(payload["x"].as_f64()?.to_le_bytes());
    out.extend(payload["z"].as_f64()?.to_le_bytes());
    if flags & 4 != 0 {
        out.extend((payload["moveSeq"].as_f64()? as u32).to_le_bytes());
    }
    if flags & 8 != 0 {
        out.extend(payload["facingYaw"].as_f64()?.to_le_bytes());
    }
    Some(out)
}
