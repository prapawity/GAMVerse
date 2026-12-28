use super::control::{id, only, units};
use super::events::{boolean, bounded, clean, count, finite, list, object, one, request};
use serde_json::Value;
use std::collections::HashSet;

pub(super) fn conversation_text(v: &Value) -> bool {
    bounded(v, 1, 512) && v.as_str().is_some_and(|s| !s.chars().any(|c| c <= '\u{1f}' || c == '\u{7f}'))
}
// These TypeScript validators call String(value), including singleton arrays.
fn coerced_one(v: &Value, allowed: &[&str]) -> bool {
    if let Some(items) = v.as_array() {
        return items.len() == 1 && items.first().is_some_and(|item| coerced_one(item, allowed));
    }
    one(v, allowed)
}
fn member(v: &Value) -> bool {
    v.is_object()
        && ["id", "sessionId", "username", "displayName", "characterId", "mediaIdentity"].iter().all(|k| conversation_text(&v[*k]))
        && v["id"] == v["username"]
}
fn conversation(v: &Value) -> bool {
    if !v.is_object()
        || !conversation_text(&v["id"])
        || !coerced_one(&v["kind"], &["meeting", "private", "proximity"])
        || !v["mediaTarget"].is_object()
        || !conversation_text(&v["mediaTarget"]["id"])
        || !count(&v["mediaTarget"]["generation"])
        || !v["mediaTarget"].get("available").is_none_or(boolean)
    {
        return false;
    }
    let Some(members) = v["members"].as_array() else {
        return false;
    };
    if members.is_empty() || members.len() > 1000 || !members.iter().all(member) {
        return false;
    }
    ["id", "sessionId", "mediaIdentity"].iter().all(|key| members.iter().filter_map(|p| p[*key].as_str()).collect::<HashSet<_>>().len() == members.len())
}
pub(super) fn conversation_snapshot(v: &Value) -> bool {
    only(v, &["officeId", "roomIncarnationId", "revision", "admissionLeaseId", "conversation"])
        && ["officeId", "roomIncarnationId"].iter().all(|k| conversation_text(&v[*k]))
        && count(&v["revision"])
        && v.get("admissionLeaseId").is_none_or(conversation_text)
        && v.get("conversation").is_some_and(|c| c.is_null() || conversation(c))
}
fn summary(v: &Value) -> bool {
    v.is_object()
        && conversation_text(&v["id"])
        && coerced_one(&v["kind"], &["meeting", "proximity"])
        && conversation_text(&v["name"])
        && count(&v["participantCount"])
        && v["participantCount"].as_f64().is_some_and(|n| n >= 1.0)
        && list(&v["participantNames"], conversation_text, 8)
        && v["location"].is_object()
        && finite(&v["location"]["x"])
        && finite(&v["location"]["z"])
}
pub(super) fn public_conversations(v: &Value) -> bool {
    object(
        v,
        &[("officeId", conversation_text), ("roomIncarnationId", conversation_text), ("revision", count), ("conversations", |x| list(x, summary, 150))],
        &[],
    )
}
fn meet_id(v: &Value) -> bool {
    id(v, 1, 128)
}
fn positive(v: &Value) -> bool {
    count(v) && v.as_f64().is_some_and(|n| n >= 1.0)
}
fn party(v: &Value) -> bool {
    v.is_object() && clean(&v["username"], 64, true) && meet_id(&v["sessionId"]) && clean(&v["displayName"], 64, true)
}
fn offer(v: &Value) -> bool {
    v.is_object()
        && ["id", "officeId", "roomIncarnationId"].iter().all(|k| meet_id(&v[*k]))
        && one(&v["kind"], &["meet", "join-me"])
        && party(&v["from"])
        && party(&v["to"])
        && positive(&v["expiresAtMs"])
        && one(&v["state"], &["pending", "accepted", "declined", "cancelled", "expired", "unavailable"])
        && positive(&v["revision"])
}
pub(super) fn meet_snapshot(v: &Value) -> bool {
    if !object(
        v,
        &[("officeId", meet_id), ("roomIncarnationId", meet_id), ("revision", positive), ("offers", |x| list(x, offer, 261)), ("requestId", request)],
        &["requestId"],
    ) {
        return false;
    }
    let Some(offers) = v["offers"].as_array() else {
        return false;
    };
    offers.iter().all(|o| o["officeId"] == v["officeId"] && o["roomIncarnationId"] == v["roomIncarnationId"])
        && offers.iter().filter_map(|o| o["id"].as_str()).collect::<HashSet<_>>().len() == offers.len()
}
pub(super) fn private_command(v: &Value) -> bool {
    if !v.is_object() || !conversation_text(&v["zoneId"]) || !request(&v["requestId"]) || !count(&v["expectedRevision"]) {
        return false;
    }
    let base = ["zoneId", "requestId", "expectedRevision", "action"];
    match v["action"].as_str() {
        Some("lock") => {
            v.get("reason").is_none_or(|r| bounded(r, 0, 160) && r.as_str().is_some_and(|s| !s.chars().any(|c| c <= '\u{1f}' || c == '\u{7f}')))
                && only(v, &["zoneId", "requestId", "expectedRevision", "action", "reason"])
        }
        Some("admit" | "decline") => conversation_text(&v["knockId"]) && only(v, &["zoneId", "requestId", "expectedRevision", "action", "knockId"]),
        Some("revoke") => conversation_text(&v["targetSessionId"]) && only(v, &["zoneId", "requestId", "expectedRevision", "action", "targetSessionId"]),
        Some("unlock" | "knock" | "cancel-knock" | "retry-media") => only(v, &base),
        _ => coerced_one(&v["action"], &["lock", "unlock", "knock", "cancel-knock", "retry-media"]) && only(v, &base),
    }
}
fn knock(v: &Value) -> bool {
    v.is_object()
        && ["id", "username", "sessionId", "displayName"].iter().all(|k| conversation_text(&v[*k]))
        && count(&v["createdAtMs"])
        && count(&v["expiresAtMs"])
        && v["expiresAtMs"].as_f64() > v["createdAtMs"].as_f64()
        && coerced_one(&v["state"], &["pending", "admitted", "declined", "cancelled", "expired", "revoked", "unavailable"])
}
fn guest(v: &Value) -> bool {
    v.is_object() && ["sessionId", "username", "displayName"].iter().all(|k| conversation_text(&v[*k])) && count(&v["expiresAtMs"])
}
fn capabilities(v: &Value) -> bool {
    v.is_object() && ["lock", "unlock", "knock", "cancelKnock", "admit", "revoke", "retryMedia"].iter().all(|k| boolean(&v[*k]))
}
pub(super) fn private_snapshot(v: &Value) -> bool {
    object(
        v,
        &[
            ("officeId", conversation_text),
            ("roomIncarnationId", conversation_text),
            ("zoneId", conversation_text),
            ("revision", count),
            ("locked", boolean),
            ("lockReason", |x| x.is_null() || bounded(x, 0, 160)),
            ("transportState", |x| coerced_one(x, &["ready", "rotating", "unavailable"])),
            ("access", |x| coerced_one(x, &["open", "admitted", "blocked"])),
            ("leaseExpiresAtMs", |x| x.is_null() || count(x)),
            ("capabilities", capabilities),
            ("ownKnock", |x| x.is_null() || knock(x)),
            ("pendingKnocks", |x| list(x, knock, 4)),
            ("revocableGuests", |x| list(x, guest, 256)),
        ],
        &[],
    )
}
pub(super) fn recording(v: &Value) -> bool {
    let Some(zone) = v["zoneId"].as_str() else {
        return false;
    };
    let Some(request) = v["requestId"].as_str() else {
        return false;
    };
    if !v.is_object()
        || units(zone) > 128
        || zone.chars().any(|c| c <= '\u{1f}' || c == '\u{7f}')
        || !(16..=64).contains(&request.len())
        || !request.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-')
        || !one(&v["action"], &["request", "consent", "started", "stop", "status"])
    {
        return false;
    }
    if v["action"] == "consent" {
        boolean(&v["accepted"]) && only(v, &["action", "zoneId", "requestId", "accepted"])
    } else {
        only(v, &["action", "zoneId", "requestId"])
    }
}
pub(super) fn thing(v: &Value) -> bool {
    one(
        v,
        &[
            "",
            "coffee",
            "thai-tea",
            "cola",
            "bubble-tea",
            "water-bottle",
            "som-tam",
            "noodles",
            "banana",
            "apple",
            "ice-cream",
            "cake",
            "laptop",
            "tablet",
            "phone",
            "book",
            "notebook",
            "pen",
            "clipboard",
            "briefcase",
            "box",
            "magnifying-glass",
            "umbrella",
            "umbrella-open",
            "watering-can",
            "broom",
            "hammer",
            "torch",
            "fishing-rod",
            "microphone",
            "megaphone",
            "guitar",
            "ukulele",
            "camera",
            "magic-wand",
            "fan",
            "flag",
            "trophy",
            "party-popper",
            "heart",
            "flowers",
            "gift",
            "balloon",
            "sign-ok",
            "sign-question",
            "sign-yes",
        ],
    )
}
