use super::complex;
use super::control::{id, only, units, uuid};
use serde_json::Value;

type Check = fn(&Value) -> bool;
pub(super) fn object(v: &Value, fields: &[(&str, Check)], optional: &[&str]) -> bool {
    v.as_object().is_some_and(|o| {
        o.keys().all(|key| fields.iter().any(|(name, _)| *name == key))
            && fields.iter().all(|(key, check)| o.get(*key).map_or_else(|| optional.contains(key), check))
    })
}
pub(super) fn finite(v: &Value) -> bool {
    v.as_f64().is_some_and(f64::is_finite)
}
pub(super) fn count(v: &Value) -> bool {
    v.as_f64().is_some_and(|n| n.fract() == 0.0 && (0.0..=9_007_199_254_740_991.0).contains(&n))
}
pub(super) fn boolean(v: &Value) -> bool {
    v.is_boolean()
}
pub(super) fn text(v: &Value) -> bool {
    v.as_str().is_some_and(|s| units(s) <= 4096)
}
pub(super) fn identifier(v: &Value) -> bool {
    text(v) && v.as_str().is_some_and(|s| !s.is_empty())
}
pub(super) fn empty(v: &Value) -> bool {
    v.is_null() || v.as_object().is_some_and(|o| o.is_empty())
}
pub(super) fn empty_object(v: &Value) -> bool {
    v.as_object().is_some_and(|o| o.is_empty())
}
pub(super) fn one(v: &Value, values: &[&str]) -> bool {
    v.as_str().is_some_and(|s| values.contains(&s))
}
pub(super) fn list(v: &Value, check: Check, max: usize) -> bool {
    v.as_array().is_some_and(|a| a.len() <= max && a.iter().all(check))
}
pub(super) fn names(v: &Value) -> bool {
    list(v, identifier, 1024)
}
pub(super) fn request(v: &Value) -> bool {
    id(v, 1, 64)
}
pub(super) fn bounded(v: &Value, min: usize, max: usize) -> bool {
    v.as_str().is_some_and(|s| (min..=max).contains(&units(s)))
}
pub(super) fn clean(v: &Value, max: usize, nonempty: bool) -> bool {
    v.as_str().is_some_and(|s| (!nonempty || !s.is_empty()) && s.chars().count() <= max && !s.chars().any(|c| c <= '\u{1f}' || c == '\u{7f}'))
}
pub(super) fn status(v: &Value) -> bool {
    one(v, &["available", "do-not-disturb", "in-meeting", "away", "back-soon", "toilet", "lunch", "coffee-break"])
}
fn reaction(v: &Value) -> bool {
    one(v, &["👍", "👏", "❤️", "😂", "🎉", "👋"])
}
fn activity_command(v: &Value) -> bool {
    let square = |s: &Value| s.as_str().is_some_and(|s| matches!(s.as_bytes(), [b'a'..=b'h', b'1'..=b'8']));
    if !object(
        v,
        &[
            ("propId", |s| bounded(s, 1, 160)),
            ("action", |s| {
                one(
                    s,
                    &[
                        "join",
                        "leave",
                        "watch",
                        "start",
                        "reset",
                        "move",
                        "pickup",
                        "pass",
                        "steal",
                        "block",
                        "charge",
                        "release",
                        "cancel-charge",
                        "hit",
                        "smash",
                    ],
                )
            }),
            ("from", square),
            ("to", square),
            ("promotion", |s| one(s, &["q", "r", "b", "n"])),
            ("yawRad", |n| n.as_f64().is_some_and(|x| x.abs() <= std::f64::consts::PI)),
            ("elevationRad", |n| n.as_f64().is_some_and(|x| (0.2..=1.5).contains(&x))),
            ("targetSessionId", |s| bounded(s, 1, 160)),
        ],
        &["from", "to", "promotion", "yawRad", "elevationRad", "targetSessionId"],
    ) {
        return false;
    }
    match v["action"].as_str() {
        Some("move") => square(&v["from"]) && square(&v["to"]),
        Some("release") => finite(&v["yawRad"]) && finite(&v["elevationRad"]),
        _ => true,
    }
}

fn team(v: &Value) -> bool {
    one(v, &["blue", "orange"])
}

fn basketball(v: &Value) -> bool {
    object(
        v,
        &[
            ("actions", |a| {
                a.as_object().is_some_and(|entries| {
                    entries.len() <= 6
                        && entries.iter().all(|(id, action)| {
                            !id.is_empty()
                                && units(id) <= 4096
                                && object(action, &[("kind", |s| one(s, &["pass", "shoot", "steal", "block"])), ("startedAtMs", finite)], &[])
                        })
                })
            }),
            ("ball", |b| {
                object(
                    b,
                    &[
                        ("position", vector),
                        ("velocity", vector),
                        ("ownerSessionId", identifier),
                        ("mode", |s| one(s, &["loose", "held", "shot", "pass"])),
                        ("atMs", finite),
                    ],
                    &["ownerSessionId"],
                )
            }),
            ("scores", |s| object(s, &[("blue", count), ("orange", count)], &[])),
            ("winnerTeam", team),
            ("chargingSessionId", identifier),
            ("chargeStartedAtMs", finite),
            ("releasedAtMs", finite),
            ("releasedBySessionId", identifier),
            ("shotBySessionId", identifier),
            ("shotTeam", team),
            ("shotPoints", count),
        ],
        &["actions", "winnerTeam", "chargingSessionId", "chargeStartedAtMs", "releasedBySessionId", "shotBySessionId", "shotTeam", "shotPoints"],
    )
}

fn badminton(v: &Value) -> bool {
    object(
        v,
        &[
            ("shuttle", |s| object(s, &[("position", vector), ("velocity", vector), ("atMs", finite)], &[])),
            ("scores", |s| object(s, &[("blue", count), ("orange", count)], &[])),
            ("servingTeam", team),
            ("serveReadyAtMs", finite),
            ("rally", boolean),
            ("lastHitTeam", team),
            ("lastHitSessionId", identifier),
            ("winnerTeam", team),
            ("actions", |a| {
                a.as_object().is_some_and(|entries| {
                    entries.len() <= 2
                        && entries.iter().all(|(id, action)| {
                            !id.is_empty() && units(id) <= 4096 && object(action, &[("kind", |s| one(s, &["hit", "smash"])), ("startedAtMs", finite)], &[])
                        })
                })
            }),
        ],
        &["lastHitTeam", "lastHitSessionId", "winnerTeam"],
    )
}

fn activity_snapshot(v: &Value) -> bool {
    object(
        v,
        &[
            ("propId", identifier),
            ("kind", |s| one(s, &["race", "chess", "basketball", "badminton"])),
            ("phase", |s| one(s, &["waiting", "playing", "finished"])),
            ("players", |a| {
                list(
                    a,
                    |p| {
                        object(
                            p,
                            &[("sessionId", identifier), ("name", text), ("score", finite), ("finishedMs", finite), ("team", team)],
                            &["finishedMs", "team"],
                        )
                    },
                    1024,
                )
            }),
            ("startedAtMs", finite),
            ("winnerSessionId", identifier),
            ("fen", text),
            ("message", text),
            ("lastMove", |m| object(m, &[("from", identifier), ("to", identifier)], &[])),
            ("basketball", basketball),
            ("badminton", badminton),
            ("legalMoves", |moves| list(moves, |m| object(m, &[("from", identifier), ("to", identifier)], &[]), 1024)),
        ],
        &["winnerSessionId", "fen", "message", "lastMove", "basketball", "badminton", "legalMoves"],
    )
}

fn vector(v: &Value) -> bool {
    object(v, &[("x", finite), ("y", finite), ("z", finite)], &[])
}
fn js_whitespace(c: char) -> bool {
    matches!(c, '\u{9}'..='\u{d}' | '\u{20}' | '\u{a0}' | '\u{1680}' | '\u{2000}'..='\u{200a}' | '\u{2028}' | '\u{2029}' | '\u{202f}' | '\u{205f}' | '\u{3000}' | '\u{feff}')
}
fn gather(v: &Value) -> bool {
    bounded(v, 1, 64) && v.as_str().is_some_and(|s| s == s.trim_matches(js_whitespace))
}
fn follow(v: &Value) -> bool {
    one(v, &["started", "stopped", "cancelled", "target-left", "unavailable", "unreachable", "blocked"])
}
fn nullable_text(v: &Value) -> bool {
    v.is_null() || text(v)
}
fn custom_status(v: &Value) -> bool {
    v.is_null() || object(v, &[("text", text), ("emoji", text), ("expiresAtMs", |x| x.is_null() || count(x))], &[])
}
fn spotlight_request(v: &Value) -> bool {
    object(v, &[("id", identifier), ("fromUsername", identifier), ("targetUsername", identifier), ("expiresAtMs", count)], &[])
}
fn prop(v: &Value) -> bool {
    v.is_object()
        && identifier(&v["id"])
        && identifier(&v["asset"])
        && finite(&v["x"])
        && finite(&v["z"])
        && ["rotation", "width", "depth", "elevation"].iter().all(|k| v.get(*k).is_none_or(finite))
        && v.get("collision").is_none_or(boolean)
        && v.get("interaction").is_none_or(Value::is_object)
}
fn map(v: &Value) -> bool {
    v.is_object()
        && v["layout"].is_object()
        && v["layout"].get("dimensions").is_none_or(|d| d.is_object() && finite(&d["width"]) && finite(&d["depth"]))
        && ["walls", "doors", "zones"].iter().all(|k| v["layout"][*k].as_array().is_some_and(|a| a.iter().all(Value::is_object)))
        && v["layout"]["props"].as_array().is_some_and(|a| a.iter().all(prop))
}
pub(super) fn input(v: &Value) -> bool {
    object(
        v,
        &[
            ("x", |n| finite(n) && n.as_f64().is_some_and(|n| n.abs() <= 1.0)),
            ("z", |n| finite(n) && n.as_f64().is_some_and(|n| n.abs() <= 1.0)),
            ("sprint", boolean),
            ("moveSeq", |n| count(n) && n.as_f64().is_some_and(|n| n > 0.0 && n <= u32::MAX as f64)),
            ("facingYaw", finite),
        ],
        &["sprint", "moveSeq", "facingYaw"],
    )
}
pub fn valid(name: &str, v: &Value, client: bool) -> bool {
    if client { client_event(name, v) } else { server_event(name, v) }
}
fn client_event(name: &str, v: &Value) -> bool {
    match name {
        "activity-command" => activity_command(v),
        "input" => input(v),
        "chat" => {
            object(
                v,
                &[
                    ("scope", |x| one(x, &["nearby", "office", "dm"])),
                    ("text", |x| {
                        bounded(x, 0, 2000)
                            && x.as_str().is_some_and(|s| {
                                s.chars().any(|c| {
                                    !(js_whitespace(c) || c <= '\u{8}' || c == '\u{b}' || c == '\u{c}' || ('\u{e}'..='\u{1f}').contains(&c) || c == '\u{7f}')
                                })
                            })
                    }),
                    ("targetUsername", identifier),
                ],
                &["targetUsername"],
            ) && (v["scope"] != "dm" || gather(&v["targetUsername"]))
        }
        "reaction" => object(v, &[("emoji", reaction)], &[]),
        "hand-raise" => object(v, &[("raised", boolean)], &[]),
        "dance" => object(v, &[("toggle", |x| x == true)], &[]),
        "gesture" => object(
            v,
            &[("id", |x| {
                one(
                    x,
                    &[
                        "",
                        "wave",
                        "wai",
                        "clap",
                        "cheer",
                        "dance",
                        "thumbs-up",
                        "nod",
                        "shake-head",
                        "point",
                        "listen",
                        "present",
                        "think",
                        "laugh",
                        "surprised",
                        "sad",
                        "stretch",
                        "yawn",
                        "drink",
                        "eat",
                        "read",
                        "phone-call",
                        "write-board",
                        "photograph",
                        "play-guitar",
                        "sing",
                        "sweep",
                        "water-plants",
                    ],
                )
            })],
            &[],
        ),
        "thing" => object(v, &[("id", complex::thing)], &[]),
        "jump" => v == true,
        "rollingChair" => {
            object(v, &[("seated", boolean), ("toggle", |x| x == true)], &["seated", "toggle"]) && (v.get("seated").is_some() != v.get("toggle").is_some())
        }
        "character" => identifier(v),
        "pet" | "weapon-equip" => text(v),
        "nickname"
        | "spotlight-sync"
        | "request-spatial-state"
        | "request-office-map"
        | "follow-stop"
        | "auto-move-cancel"
        | "stand"
        | "public-conversations-request" => empty(v),
        "media-activity" => object(v, &[("microphone", boolean), ("camera", boolean), ("screenShare", boolean)], &[]),
        "user-status" => {
            only(v, &["status", "customStatus", "requestId"])
                && status(&v["status"])
                && v.get("requestId").is_none_or(request)
                && v.get("customStatus").is_none_or(|s| {
                    s.is_null()
                        || s.is_object()
                            && clean(&s["text"], 80, false)
                            && clean(&s["emoji"], 16, false)
                            && (s["expiresAtMs"].is_null() && s.get("expiresAtMs").is_some() || count(&s["expiresAtMs"]))
                })
        }
        "spotlight" => {
            only(v, &["action", "targetUsername", "requestId", "accept"])
                && match v["action"].as_str() {
                    Some("request" | "stop") => gather(&v["targetUsername"]),
                    Some("respond") => bounded(&v["requestId"], 8, 128) && boolean(&v["accept"]),
                    Some("cancel") => bounded(&v["requestId"], 8, 128),
                    _ => false,
                }
        }
        "map-edit-lock" => object(v, &[("active", boolean)], &[]),
        "blaster-shot" => object(v, &[("start", vector), ("end", vector), ("targetSessionId", identifier)], &["targetSessionId"]),
        "vehicle" => v == "",
        "vehicle-interact" => v == "" || object(v, &[("propId", identifier), ("vehicleId", text)], &["vehicleId"]),
        "ghost-mode" => object(v, &[("enabled", boolean)], &[]),
        "wave" => object(v, &[("targetSessionId", identifier)], &[]),
        "follow-player" | "auto-move-to-player" => object(v, &[("targetSessionId", |x| bounded(x, 1, 128)), ("requestId", request)], &["requestId"]),
        "follow-cancel" => object(v, &[("followerSessionId", identifier)], &[]),
        "auto-move" => object(
            v,
            &[("x", finite), ("z", finite), ("randomVehicle", boolean), ("doubleClick", boolean), ("requestId", request)],
            &["randomVehicle", "doubleClick", "requestId"],
        ),
        "sit" => object(v, &[("seatId", |x| bounded(x, 1, 200)), ("requestId", request)], &["requestId"]),
        "auto-move-to-restroom" => object(v, &[("requestId", request)], &["requestId"]),
        "return-to-desk" => object(v, &[("deskId", |x| uuid(x, false)), ("requestId", request)], &["requestId"]),
        "conversation-snapshot-request" | "meet-sync" => empty_object(v),
        "approach-conversation" => object(v, &[("conversationId", complex::conversation_text), ("requestId", request)], &[]),
        "meet-create" => object(v, &[("requestId", request), ("kind", |x| one(x, &["meet", "join-me"])), ("targetSessionId", |x| id(x, 1, 128))], &[]),
        "meet-action" => object(
            v,
            &[
                ("requestId", request),
                ("offerId", |x| id(x, 1, 128)),
                ("expectedRevision", |x| count(x) && x.as_f64().is_some_and(|n| n >= 1.0)),
                ("action", |x| one(x, &["accept", "decline", "cancel"])),
            ],
            &[],
        ),
        "private-zone-access-request" => object(v, &[("zoneId", complex::conversation_text), ("requestId", request)], &[]),
        "private-zone-command" => complex::private_command(v),
        "zone-lock" => object(v, &[("zoneId", complex::conversation_text), ("locked", boolean)], &[]),
        "meeting-recording-control" => complex::recording(v),
        _ => false,
    }
}
fn server_event(name: &str, v: &Value) -> bool {
    match name {
        "server-version" => object(v, &[("version", identifier)], &[]),
        "office-role" => object(v, &[("role", |x| one(x, &["owner", "admin", "user", "maintainer"]))], &[]),
        "map-revision" => object(v, &[("revision", count)], &[]),
        "signal-time" => object(v, &[("nowMs", |x| finite(x) && x.as_f64().is_some_and(|n| n >= 0.0))], &[]),
        "proximity" => object(v, &[("sessionIds", names)], &[]),
        "proximity-group" => object(v, &[("groupId", nullable_text)], &[]),
        "meeting-zone" => object(v, &[("meetingId", text), ("active", boolean)], &[]),
        "private-zone" => object(v, &[("zoneId", nullable_text)], &[]),
        "media-zone" => object(
            v,
            &[("zoneId", nullable_text), ("kind", |x| one(x, &["meeting", "private", "public", "desk", "restroom"])), ("name", text), ("locked", boolean)],
            &[],
        ),
        "room-presence" => object(v, &[("direction", |x| one(x, &["enter", "exit"])), ("displayName", text), ("zoneId", identifier)], &[]),
        "spotlight-state" => object(v, &[("usernames", names), ("epoch", identifier)], &[]),
        "spotlight-requests" => object(v, &[("incoming", |x| list(x, spotlight_request, 1024)), ("outgoing", |x| list(x, spotlight_request, 1024))], &[]),
        "spotlight-error" => object(v, &[("error", text), ("targetUsername", text)], &["targetUsername"]),
        "chat-message" => object(
            v,
            &[
                ("sessionId", identifier),
                ("id", identifier),
                ("officeId", identifier),
                ("scope", |x| one(x, &["nearby", "office", "dm"])),
                ("senderUsername", identifier),
                ("recipientUsername", text),
                ("text", text),
                ("createdAt", identifier),
            ],
            &["recipientUsername"],
        ),
        "chat-error" => object(
            v,
            &[
                ("error", text),
                ("reason", |x| one(x, &["tooFast", "readerGone", "failed"])),
                ("scope", |x| one(x, &["nearby", "office", "dm"])),
                ("targetUsername", text),
                ("text", text),
            ],
            &["scope", "targetUsername", "text"],
        ),
        "reaction" => object(v, &[("sessionId", identifier), ("emoji", reaction)], &[]),
        "player-jump" => object(v, &[("sessionId", identifier)], &[]),
        "blaster-shot" => object(v, &[("shooterSessionId", identifier), ("weaponId", identifier), ("start", vector), ("end", vector)], &[]),
        "blaster-hit" => object(v, &[("shooterName", text)], &[]),
        "map-edit-lock" => object(v, &[("editorUsername", nullable_text)], &[]),
        "map-edit-lock-result" => object(v, &[("granted", boolean), ("error", text), ("editorUsername", nullable_text)], &["error", "editorUsername"]),
        "ghost-mode-status" => object(v, &[("sessionId", identifier), ("enabled", boolean)], &[]),
        "ghost-mode-hint" | "vehicle-exited" | "booking-notices" => empty(v),
        "vehicle-interact-status" => object(v, &[("status", |x| one(x, &["entered", "occupied", "too-far"])), ("vehicleId", identifier)], &["vehicleId"]),
        "zone-locks" => object(v, &[("zoneIds", names)], &[]),
        "activity-error" => object(v, &[("message", text)], &[]),
        "activity-state" => object(v, &[("serverTimeMs", finite), ("activities", |a| list(a, activity_snapshot, 1024))], &[]),
        "platform-features" => object(v, &[("mapEditing", boolean), ("propEditing", boolean)], &[]),
        "desk-zone-updated" => object(v, &[("zoneId", identifier), ("name", text), ("ownerUsername", nullable_text)], &[]),
        "office-desks-changed" => object(v, &[("officeId", identifier), ("configVersion", count)], &[]),
        "user-status" => {
            object(v, &[("sessionId", identifier), ("status", status), ("customStatus", custom_status), ("requestId", identifier)], &["requestId"])
        }
        "user-status-error" => object(v, &[("error", text), ("requestId", identifier)], &["requestId"]),
        "auto-move-status" => object(
            v,
            &[
                ("status", |x| one(x, &["started", "arrived", "cancelled", "blocked", "unreachable"])),
                ("destination", |x| x.is_object() && finite(&x["x"]) && finite(&x["z"])),
                ("lastMoveSeq", |x| count(x) && x.as_f64().is_some_and(|n| n <= u32::MAX as f64)),
                ("name", Value::is_string),
                ("aim", Value::is_string),
                ("reason", Value::is_string),
                ("requestId", Value::is_string),
                ("message", Value::is_string),
            ],
            &["destination", "lastMoveSeq", "name", "aim", "reason", "requestId", "message"],
        ),
        "seat-offer" => v.is_null() || object(v, &[("seatId", |x| bounded(x, 1, 200)), ("lie", boolean)], &[]),
        "moved-aside" => object(v, &[("why", |x| one(x, &["placed", "shut-in"]))], &[]),
        "follow-status" => object(v, &[("status", follow), ("targetSessionId", identifier), ("targetName", text)], &["targetName"]),
        "follow-alert" => object(v, &[("followerSessionId", identifier), ("followerName", text)], &[]),
        "follow-ended" => object(v, &[("followerSessionId", identifier), ("reason", follow)], &[]),
        "wave-status" => object(v, &[("status", |x| one(x, &["not-here", "waiting", "sent"])), ("targetName", nullable_text)], &[]),
        "wave-notification" => object(v, &[("senderSessionId", identifier), ("senderUsername", text), ("senderName", text)], &["senderUsername"]),
        "conversation-snapshot" => complex::conversation_snapshot(v),
        "public-conversations" => complex::public_conversations(v),
        "approach-conversation-result" => {
            object(v, &[("requestId", identifier), ("status", |x| one(x, &["started", "unreachable"])), ("message", text)], &["message"])
        }
        "meet-offers" => complex::meet_snapshot(v),
        "meet-error" => object(v, &[("requestId", request), ("error", |x| clean(x, 256, true))], &[]),
        "meet-notice" => object(
            v,
            &[
                ("offerId", |x| id(x, 1, 128)),
                ("offerKind", |x| one(x, &["meet", "join-me"])),
                ("kind", |x| one(x, &["coming", "here", "stopped", "no-way", "locked"])),
                ("sessionId", |x| id(x, 1, 128)),
                ("name", |x| clean(x, 64, true)),
            ],
            &[],
        ),
        "private-zone-access" => complex::private_snapshot(v),
        "private-zone-result" => object(v, &[("requestId", request), ("ok", boolean), ("error", complex::conversation_text)], &["error"]),
        "meeting-recording-consent-request" => object(v, &[("zoneId", identifier), ("requestId", identifier), ("requesterName", text)], &[]),
        "meeting-recording-state" => object(
            v,
            &[
                ("zoneId", identifier),
                ("requestId", identifier),
                ("requesterSessionId", identifier),
                ("status", |x| {
                    one(x, &["none", "error", "approved", "awaiting-consent", "consent-progress", "recording", "declined", "expired", "stopped", "cancelled"])
                }),
                ("requesterName", text),
                ("participantCount", count),
                ("acceptedCount", count),
                ("declinedBy", text),
                ("message", text),
            ],
            &["requesterSessionId", "requesterName", "participantCount", "acceptedCount", "declinedBy", "message"],
        ),
        "office-map" => object(v, &[("config", map), ("configVersion", count), ("desksVersion", count), ("revision", count)], &[]),
        "props-changed" => {
            object(v, &[("baseRevision", count), ("revision", count), ("configVersion", count), ("upsert", |x| list(x, prop, 1024)), ("removed", names)], &[])
        }
        _ => false,
    }
}
