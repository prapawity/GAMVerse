use super::{FIELD_STRING_BYTES, MAX_PEOPLE, SERVER_FRAME_BYTES, SESSION_ID_BYTES};
use serde_json::{Map, Value, json};
use std::collections::HashSet;

pub const FIELDS: [(&str, &str); 37] = [
    ("x", "f32"),
    ("z", "f32"),
    ("rotation", "f32"),
    ("lastMoveSeq", "u32"),
    ("markerX", "f32"),
    ("markerZ", "f32"),
    ("markerRotation", "f32"),
    ("hasDetailedPosition", "bool"),
    ("vehiclePropX", "f32"),
    ("vehiclePropZ", "f32"),
    ("vehiclePropRotation", "f32"),
    ("worldVersion", "u8"),
    ("displayName", "str"),
    ("username", "str"),
    ("characterId", "str"),
    ("petId", "str"),
    ("vehicleId", "str"),
    ("vehicleMode", "str"),
    ("vehiclePropId", "str"),
    ("sittingPropId", "str"),
    ("dancing", "bool"),
    ("handRaised", "bool"),
    ("weaponId", "str"),
    ("status", "str"),
    ("presence", "str"),
    ("microphoneEnabled", "bool"),
    ("cameraEnabled", "bool"),
    ("screenShareEnabled", "bool"),
    ("isMaintainer", "bool"),
    ("customStatusText", "str"),
    ("customStatusEmoji", "str"),
    ("customStatusExpiresAtMs", "f64"),
    ("rollingChair", "bool"),
    ("gestureId", "str"),
    ("gestureStartedAtMs", "f64"),
    ("handThingId", "str"),
    ("ridingHorse", "bool"),
];
pub(crate) const DETAIL: [&str; 7] = ["x", "z", "rotation", "lastMoveSeq", "vehiclePropX", "vehiclePropZ", "vehiclePropRotation"];

struct Reader<'a> {
    bytes: &'a [u8],
    offset: usize,
}
impl Reader<'_> {
    fn take<const N: usize>(&mut self) -> Option<[u8; N]> {
        let end = self.offset.checked_add(N)?;
        let array = self.bytes.get(self.offset..end)?.try_into().ok()?;
        self.offset = end;
        Some(array)
    }
    fn u8(&mut self) -> Option<u8> {
        Some(u8::from_le_bytes(self.take()?))
    }
    fn u16(&mut self) -> Option<u16> {
        Some(u16::from_le_bytes(self.take()?))
    }
    fn u32(&mut self) -> Option<u32> {
        Some(u32::from_le_bytes(self.take()?))
    }
    fn bool(&mut self) -> Option<bool> {
        match self.u8()? {
            0 => Some(false),
            1 => Some(true),
            _ => None,
        }
    }
    fn string(&mut self, limit: usize) -> Option<String> {
        let length = usize::from(self.u16()?);
        if length > limit {
            return None;
        }
        let end = self.offset.checked_add(length)?;
        let text = std::str::from_utf8(self.bytes.get(self.offset..end)?).ok()?.to_owned();
        self.offset = end;
        Some(text)
    }
    fn field(&mut self, kind: &str) -> Option<Value> {
        Some(match kind {
            "str" => json!(self.string(FIELD_STRING_BYTES)?),
            "bool" => json!(self.bool()?),
            "u8" => json!(self.u8()?),
            "u32" => json!(self.u32()?),
            "f32" => {
                let n = f32::from_le_bytes(self.take()?) as f64;
                if !n.is_finite() {
                    return None;
                }
                json!(n)
            }
            "f64" => {
                let n = f64::from_le_bytes(self.take()?);
                if !n.is_finite() {
                    return None;
                }
                json!(n)
            }
            _ => return None,
        })
    }
}
fn string(out: &mut Vec<u8>, value: &Value, limit: usize) -> Option<()> {
    let bytes = value.as_str()?.as_bytes();
    if bytes.len() > limit {
        return None;
    }
    out.extend(u16::try_from(bytes.len()).ok()?.to_le_bytes());
    out.extend(bytes);
    Some(())
}
fn field(out: &mut Vec<u8>, value: &Value, kind: &str) -> Option<()> {
    match kind {
        "str" => string(out, value, FIELD_STRING_BYTES)?,
        "bool" => out.push(u8::from(value.as_bool()?)),
        "f32" => {
            let n = value.as_f64()? as f32;
            if !n.is_finite() {
                return None;
            }
            out.extend(n.to_le_bytes());
        }
        "f64" => {
            let n = value.as_f64()?;
            if !n.is_finite() {
                return None;
            }
            out.extend(n.to_le_bytes());
        }
        "u8" | "u32" => {
            let n = value.as_f64()?;
            let max = if kind == "u8" { 255.0 } else { u32::MAX as f64 };
            if !n.is_finite() || n.fract() != 0.0 || n < 0.0 || n > max {
                return None;
            }
            if kind == "u8" {
                out.push(n as u8);
            } else {
                out.extend((n as u32).to_le_bytes());
            }
        }
        _ => return None,
    }
    Some(())
}
fn valid_fields(add: bool, fields: &Map<String, Value>) -> bool {
    if let Some(detail) = fields.get("hasDetailedPosition") {
        // The TS validator checks the same presence invariant before field type checks.
        if DETAIL.iter().any(|key| fields.contains_key(*key) != (detail == true)) {
            return false;
        }
    }
    if add {
        fields.contains_key("hasDetailedPosition")
            && FIELDS.iter().all(|(key, _)| fields.contains_key(*key) || fields.get("hasDetailedPosition") == Some(&Value::Bool(false)) && DETAIL.contains(key))
    } else {
        !fields.is_empty()
    }
}
struct Records {
    full: bool,
    removed: HashSet<usize>,
    written: HashSet<usize>,
    ids: HashSet<String>,
}
impl Records {
    fn new(full: bool, count: usize) -> Option<Self> {
        (count <= MAX_PEOPLE * if full { 1 } else { 2 }).then(|| Self { full, removed: HashSet::new(), written: HashSet::new(), ids: HashSet::new() })
    }
    fn accept(&mut self, change: &Value) -> Option<()> {
        let slot = change["slot"].as_u64().and_then(|n| usize::try_from(n).ok()).or_else(|| {
            let n = change["slot"].as_f64()?;
            (n >= 0.0 && n.fract() == 0.0 && n < MAX_PEOPLE as f64).then_some(n as usize)
        })?;
        if slot >= MAX_PEOPLE || self.written.contains(&slot) {
            return None;
        }
        match change["op"].as_str()? {
            "remove" => {
                if self.full || !self.written.is_empty() || !self.removed.insert(slot) {
                    return None;
                }
                return Some(());
            }
            "add" => {
                let id = change["sessionId"].as_str()?;
                if id.is_empty() || !self.ids.insert(id.to_owned()) {
                    return None;
                }
            }
            "update" => {
                if self.full || self.removed.contains(&slot) {
                    return None;
                }
            }
            _ => return None,
        }
        self.written.insert(slot);
        valid_fields(change["op"] == "add", change["fields"].as_object()?).then_some(())
    }
}
pub(super) fn decode(bytes: &[u8]) -> Option<Value> {
    let full = *bytes.get(1)? == 2;
    let mut input = Reader { bytes, offset: 2 };
    let count = usize::from(input.u16()?);
    let mut accept = Records::new(full, count)?;
    let mut changes = Vec::with_capacity(count);
    for _ in 0..count {
        let word = input.u16()?;
        if word & 0xc000 == 0xc000 {
            return None;
        }
        let slot = word & 0x3fff;
        let change = if word & 0x8000 != 0 {
            json!({"op":"remove","slot":slot})
        } else {
            let session = if word & 0x4000 != 0 { Some(input.string(SESSION_ID_BYTES)?) } else { None };
            let low = input.u8()?;
            let high = if low & 0x80 != 0 { input.u32()? } else { 0 };
            if low & 0x80 != 0 && (high == 0 || high >= (1 << (FIELDS.len() - 7))) {
                return None;
            }
            let mut fields = Map::new();
            for (i, (name, kind)) in FIELDS.iter().enumerate() {
                let selected = if i < 7 { u32::from(low) & (1 << i) != 0 } else { high & (1 << (i - 7)) != 0 };
                if selected {
                    fields.insert((*name).into(), input.field(kind)?);
                }
            }
            match session {
                Some(id) => json!({"op":"add","slot":slot,"sessionId":id,"fields":fields}),
                None => json!({"op":"update","slot":slot,"fields":fields}),
            }
        };
        accept.accept(&change)?;
        changes.push(change);
    }
    let mut frame = json!({"type":if full { "full" } else { "patch" },"changes":changes});
    if input.bool()? {
        let epoch = input.string(4096)?;
        let count = usize::from(input.u16()?);
        if count > MAX_PEOPLE {
            return None;
        }
        let mut names = HashSet::new();
        let mut usernames = Vec::with_capacity(count);
        for _ in 0..count {
            let name = input.string(128)?;
            if name.is_empty() || !names.insert(name.clone()) {
                return None;
            }
            usernames.push(json!([name, input.bool()?]));
        }
        frame["spotlight"] = json!({"epoch":epoch,"usernames":usernames});
    } else if full {
        return None;
    }
    (input.offset == bytes.len()).then_some(frame)
}
pub(super) fn encode(frame: &Value) -> Option<Vec<u8>> {
    let full = frame["type"] == "full";
    let changes = frame["changes"].as_array()?;
    let mut accept = Records::new(full, changes.len())?;
    let mut out = vec![1, if full { 2 } else { 3 }];
    out.extend(u16::try_from(changes.len()).ok()?.to_le_bytes());
    for change in changes {
        accept.accept(change)?;
        let slot = change["slot"].as_f64()? as u16;
        let op = change["op"].as_str()?;
        out.extend(
            (slot
                | match op {
                    "add" => 0x4000,
                    "remove" => 0x8000,
                    _ => 0,
                })
            .to_le_bytes(),
        );
        if op == "remove" {
            continue;
        }
        if op == "add" {
            string(&mut out, &change["sessionId"], SESSION_ID_BYTES)?;
        }
        let fields = change["fields"].as_object()?;
        let mut low = 0u8;
        let mut high = 0u32;
        for key in fields.keys() {
            let index = FIELDS.iter().position(|(name, _)| name == key)?;
            if index < 7 {
                low |= 1 << index;
            } else {
                high |= 1 << (index - 7);
            }
        }
        out.push(low | if high != 0 { 0x80 } else { 0 });
        if high != 0 {
            out.extend(high.to_le_bytes());
        }
        for (name, kind) in FIELDS {
            if let Some(value) = fields.get(name) {
                field(&mut out, value, kind)?;
            }
        }
        if out.len() > SERVER_FRAME_BYTES {
            return None;
        }
    }
    if let Some(spotlight) = frame.get("spotlight").filter(|v| !v.is_null()) {
        out.push(1);
        string(&mut out, &spotlight["epoch"], 4096)?;
        let names = spotlight["usernames"].as_array()?;
        if names.len() > MAX_PEOPLE {
            return None;
        }
        out.extend(u16::try_from(names.len()).ok()?.to_le_bytes());
        let mut seen = HashSet::new();
        for entry in names {
            let name = entry.get(0)?.as_str()?;
            if name.is_empty() || !seen.insert(name) {
                return None;
            }
            string(&mut out, &json!(name), 128)?;
            out.push(u8::from(entry.get(1)?.as_bool()?));
        }
    } else {
        if full {
            return None;
        }
        out.push(0);
    }
    (out.len() <= SERVER_FRAME_BYTES).then_some(out)
}
