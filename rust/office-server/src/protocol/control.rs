use super::events;
use serde_json::Value;

pub(super) fn units(value: &str) -> usize {
    value.encode_utf16().count()
}
pub(super) fn only(value: &Value, keys: &[&str]) -> bool {
    value.as_object().is_some_and(|v| v.keys().all(|key| keys.contains(&key.as_str())))
}
pub(super) fn id(value: &Value, min: usize, max: usize) -> bool {
    value.as_str().is_some_and(|s| s.len() >= min && s.len() <= max && s.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'_' || c == b'-'))
}
pub(super) fn uuid(value: &Value, lower: bool) -> bool {
    value.as_str().is_some_and(|s| {
        s.len() == 36
            && s.bytes().enumerate().all(
                |(i, b)| {
                    if [8, 13, 18, 23].contains(&i) { b == b'-' } else { b.is_ascii_hexdigit() && (!lower || !b.is_ascii_uppercase()) }
                },
            )
    })
}
fn tree(value: &Value, depth: usize, remaining: &mut usize) -> bool {
    if depth > 32 || *remaining == 0 {
        return false;
    }
    *remaining -= 1;
    match value {
        Value::Array(items) => items.iter().all(|v| tree(v, depth + 1, remaining)),
        Value::Object(fields) => fields.iter().all(|(key, v)| {
            !["__proto__", "prototype", "constructor", "sessionToken", "cookie", "passwordHash", "reconnectionToken"].contains(&key.as_str())
                && tree(v, depth + 1, remaining)
        }),
        Value::Number(n) => n.as_f64().is_some_and(f64::is_finite),
        _ => true,
    }
}
fn options(value: &Value) -> bool {
    only(value, &["officeId", "lastPosition", "tab", "comeback", "mapByHttp"])
        && uuid(&value["officeId"], true)
        && value.get("tab").is_none_or(|v| id(v, 8, 64))
        && value.get("comeback").is_none_or(|v| v == true && value.get("tab").is_some())
        && value.get("mapByHttp").is_none_or(|v| v == true)
        && value.get("lastPosition").is_none_or(|v| only(v, &["x", "z"]) && events::finite(&v["x"]) && events::finite(&v["z"]))
}
pub(super) fn valid(value: &Value, client: bool) -> bool {
    if !value.is_object() || !tree(value, 0, &mut if client { 256 } else { 250_000 }) {
        return false;
    }
    match value["type"].as_str() {
        Some("join") => client && only(value, &["type", "options"]) && options(&value["options"]),
        Some(kind @ ("joined" | "return")) => {
            client == (kind == "return")
                && only(value, &["type", "roomId", "sessionId", "ticket"])
                && ["roomId", "sessionId", "ticket"].iter().all(|key| id(&value[*key], 1, 128))
        }
        Some(kind @ ("refused" | "error")) => {
            !client
                && only(value, &["type", "code", "message"])
                && value["message"].as_str().is_some_and(|s| units(s) <= 1024)
                && value["code"].as_f64().is_some_and(|n| {
                    n.fract() == 0.0 && if kind == "refused" { [401., 403., 409., 423., 429., 503., 410.].contains(&n) } else { (0.0..=65535.0).contains(&n) }
                })
        }
        Some("event") => {
            only(value, &["type", "event", "payload"])
                && value.get("payload").is_some()
                && value["event"].as_str().is_some_and(|name| name != "input" && events::valid(name, &value["payload"], client))
        }
        Some("ping" | "leave") => client && only(value, &["type"]),
        Some("pong") => !client && only(value, &["type"]),
        _ => false,
    }
}
