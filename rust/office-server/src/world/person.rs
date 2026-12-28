use office_rules::{Position, movement::Intent};
use serde_json::{Value, json};
use std::{cell::RefCell, sync::Arc};

#[derive(Clone, Copy, Debug)]
pub(super) struct Input {
    pub intent: Intent,
    pub sprint: bool,
    pub at_ms: u64,
}
type Images = Option<(Arc<Value>, Arc<Value>)>;
pub(super) struct Person {
    pub fields: Value,
    pub position: Position,
    pub rotation: f64,
    pub input: Option<Input>,
    pub ghost: bool,
    pub last_jump_ms: Option<u64>,
    pub last_hint_ms: Option<u64>,
    pub zone_id: Option<String>,
    pub teleport_limiter: super::limits::TeleportLimiter,
    images: RefCell<Images>,
}
pub(super) const DETAIL_FIELDS: [&str; 7] = ["x", "z", "rotation", "lastMoveSeq", "vehiclePropX", "vehiclePropZ", "vehiclePropRotation"];
impl Person {
    pub fn new(profile: &Value, at: Position) -> Self {
        let username = profile.get("username").and_then(Value::as_str).unwrap_or("");
        let nickname = profile.get("nickname").and_then(Value::as_str).map(str::trim).filter(|v| !v.is_empty()).unwrap_or(username);
        let mut fields = json!({"x":at.x,"z":at.z,"rotation":0,"lastMoveSeq":0,"markerX":at.x,"markerZ":at.z,"markerRotation":0,"hasDetailedPosition":true,
            "vehiclePropX":at.x,"vehiclePropZ":at.z,"vehiclePropRotation":0,"worldVersion":4,"displayName":nickname,"username":username,
            "characterId":profile.get("characterId").and_then(Value::as_str).unwrap_or("character-female-a"),
            "petId":"","vehicleId":"","vehicleMode":"","vehiclePropId":"","sittingPropId":"","dancing":false,"handRaised":false,"weaponId":"",
            "status":"available","presence":"online","microphoneEnabled":false,"cameraEnabled":false,"screenShareEnabled":false,"isMaintainer":false,
            "customStatusText":"","customStatusEmoji":"","customStatusExpiresAtMs":0,"rollingChair":false,"gestureId":"","gestureStartedAtMs":0,"handThingId":"","ridingHorse":false});
        apply_profile(&mut fields, profile);
        Self {
            fields,
            position: at,
            rotation: 0.0,
            input: None,
            ghost: false,
            last_jump_ms: None,
            last_hint_ms: None,
            zone_id: None,
            images: RefCell::new(None),
            teleport_limiter: super::limits::TeleportLimiter::default(),
        }
    }
    pub fn online(&self) -> bool {
        self.fields["presence"] == "online"
    }
    pub fn invalidate(&self) {
        *self.images.borrow_mut() = None;
    }
    pub fn image(&self, detailed: bool) -> Arc<Value> {
        if let Some((detail, marker)) = self.images.borrow().as_ref() {
            return Arc::clone(if detailed { detail } else { marker });
        }
        let detail = Arc::new(self.build_image(true));
        let marker = Arc::new(self.build_image(false));
        let image = Arc::clone(if detailed { &detail } else { &marker });
        *self.images.borrow_mut() = Some((detail, marker));
        image
    }
    fn build_image(&self, detailed: bool) -> Value {
        let mut fields = self.fields.clone();
        fields["hasDetailedPosition"] = json!(detailed);
        if let Some(object) = fields.as_object_mut() {
            if !detailed {
                for key in DETAIL_FIELDS {
                    object.remove(key);
                }
            }
            for key in ["x", "z", "rotation", "markerX", "markerZ", "markerRotation", "vehiclePropX", "vehiclePropZ", "vehiclePropRotation"] {
                if let Some(n) = object.get(key).and_then(Value::as_f64) {
                    object.insert(key.into(), json!(f64::from(n as f32)));
                }
            }
        }
        fields
    }
}
pub(super) fn apply_profile(fields: &mut Value, profile: &Value) {
    for key in ["status", "customStatusText", "customStatusEmoji", "customStatusExpiresAtMs"] {
        if let Some(value) = profile.get(key) {
            fields[key] = value.clone();
        }
    }
    fields["isMaintainer"] = json!(profile["role"] == "maintainer");
}
