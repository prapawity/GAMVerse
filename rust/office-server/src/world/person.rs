use office_rules::{Position, movement::Intent};
use serde_json::Value;
use std::sync::Arc;

use crate::protocol::FIELD_STRING_BYTES;

#[derive(Clone, Copy, Debug)]
pub(super) struct Input {
    pub intent: Intent,
    pub sprint: bool,
    pub at_ms: u64,
}

// Only these profile fields can reach the wire. Returns refresh status and role,
// but keep the original avatar and name, including on an unchecked return.
#[derive(Clone, PartialEq)]
pub(super) struct Profile {
    pub display_name: String,
    pub username: String,
    pub character_id: String,
    pub status: String,
    pub is_maintainer: bool,
    pub custom_status_text: String,
    pub custom_status_emoji: String,
    pub custom_status_expires_at_ms: f64,
}

fn text(value: &str) -> Option<String> {
    (value.len() <= FIELD_STRING_BYTES).then(|| value.to_owned())
}

impl Profile {
    fn new(value: &Value) -> Option<Self> {
        let username = value.get("username").and_then(Value::as_str).unwrap_or("");
        let nickname = value.get("nickname").and_then(Value::as_str).map(str::trim).filter(|v| !v.is_empty()).unwrap_or(username);
        let mut profile = Self {
            display_name: text(nickname)?,
            username: text(username)?,
            character_id: text(value.get("characterId").and_then(Value::as_str).unwrap_or("character-female-a"))?,
            status: "available".into(),
            is_maintainer: false,
            custom_status_text: String::new(),
            custom_status_emoji: String::new(),
            custom_status_expires_at_ms: 0.,
        };
        profile.apply(value)?;
        Some(profile)
    }

    pub fn apply(&mut self, value: &Value) -> Option<()> {
        for (key, target) in
            [("status", &mut self.status), ("customStatusText", &mut self.custom_status_text), ("customStatusEmoji", &mut self.custom_status_emoji)]
        {
            if let Some(v) = value.get(key) {
                *target = text(v.as_str()?)?;
            }
        }
        if let Some(v) = value.get("customStatusExpiresAtMs") {
            self.custom_status_expires_at_ms = v.as_f64().filter(|n| n.is_finite())?;
        }
        self.is_maintainer = value["role"] == "maintainer";
        Some(())
    }
}

#[derive(Clone, Copy, PartialEq)]
pub(super) struct Pose {
    pub x: f32,
    pub z: f32,
    pub rotation: f32,
}

impl Pose {
    // Walkable coordinates are bounded by the finished map, yaw by facing().
    pub fn new(at: Position, rotation: f64) -> Self {
        let pose = Self { x: at.x as f32, z: at.z as f32, rotation: rotation as f32 };
        debug_assert!(pose.x.is_finite() && pose.z.is_finite() && pose.rotation.is_finite());
        pose
    }
}

// Published precision only. The simulation and visibility tests retain f64.
#[derive(Clone, PartialEq)]
pub(super) struct Image {
    pub world_version: u8,
    pub pose: Pose,
    pub marker: Pose,
    pub vehicle: Pose,
    pub mount: super::vehicles::Mount,
    pub sitting: Option<Arc<str>>,
    pub last_move_seq: u32,
    pub riding_horse: bool,
    pub media: [bool; 3],
    pub presence: &'static str,
    pub profile: Arc<Profile>,
    pub signals: super::signals::Signals,
}

pub(super) struct Person {
    pub editing: bool,
    pub world_version: u8,
    pub access: Arc<[office_rules::collision::Blocker]>,
    pub position: Position,
    pub rotation: f64,
    pub marker: Pose,
    pub vehicle: Pose,
    pub mount: super::vehicles::Mount,
    pub sitting: Option<Arc<str>>,
    pub last_move_seq: u32,
    pub riding_horse: bool,
    pub media: [bool; 3],
    pub presence: &'static str,
    pub profile: Arc<Profile>,
    pub signals: super::signals::Signals,
    pub input: Option<Input>,
    pub connected: bool,
    pub next_search_ms: u64,
    pub moving: bool,
    pub offered: Option<usize>,
    pub next_offer_ms: u64,
    pub travel: Option<super::travel::Travel>,
    pub ghost: bool,
    pub last_jump_ms: Option<u64>,
    pub last_hint_ms: Option<u64>,
    pub zone_id: Option<String>,
    pub teleport_limiter: super::limits::TeleportLimiter,
    published: Option<Arc<Image>>,
}

const JUMP_DURATION_MS: u64 = 650;
impl Person {
    pub(super) fn can_jump(&self, now_ms: u64) -> bool {
        self.available()
            && !self.mount.driving()
            && self.sitting.is_none()
            && !self.riding_horse
            && self.last_jump_ms.is_none_or(|at| now_ms.saturating_sub(at) >= JUMP_DURATION_MS)
    }
    /// A direction stands immediately, even when a stop follows before the tick.
    /// Return whether the room should cancel travel.
    pub(super) fn manual_input(&mut self, payload: &Value, now_ms: u64) -> bool {
        let (Some(x), Some(z)) = (payload["x"].as_f64(), payload["z"].as_f64()) else { return false };
        self.input = Some(Input {
            intent: Intent { x, z, facing_yaw: payload.get("facingYaw").and_then(Value::as_f64).filter(|v| v.is_finite()) },
            sprint: payload["sprint"] == true,
            at_ms: now_ms,
        });
        if let Some(seq) = payload.get("moveSeq").and_then(Value::as_u64).filter(|v| *v > 0 && *v <= u32::MAX as u64) {
            self.last_move_seq = seq as u32;
        }
        let moving = x != 0. || z != 0.;
        if moving {
            self.sitting = None;
            self.riding_horse = false;
            self.signals.stand_for_movement();
        }
        moving
    }
    pub fn new(profile: &Value, at: Position) -> Option<Self> {
        let pose = Pose::new(at, 0.);
        Some(Self {
            editing: false,
            world_version: 4,
            access: Arc::default(),
            position: at,
            rotation: 0.0,
            marker: pose,
            vehicle: pose,
            mount: Default::default(),
            sitting: None,
            moving: false,
            offered: None,
            next_offer_ms: 0,
            last_move_seq: 0,
            media: [false; 3],
            presence: "online",
            profile: Arc::new(Profile::new(profile)?),
            signals: Default::default(),
            input: None,
            connected: true,
            next_search_ms: 0,
            travel: None,
            riding_horse: false,
            ghost: false,
            last_jump_ms: None,
            last_hint_ms: None,
            zone_id: None,
            published: None,
            teleport_limiter: super::limits::TeleportLimiter::default(),
        })
    }
    pub fn online(&self) -> bool {
        self.presence == "online"
    }
    pub fn publish(&mut self) -> &Arc<Image> {
        let image = Image {
            world_version: self.world_version,
            pose: Pose::new(self.position, self.rotation),
            marker: self.marker,
            vehicle: self.vehicle,
            mount: self.mount.clone(),
            sitting: self.sitting.clone(),
            last_move_seq: self.last_move_seq,
            riding_horse: self.riding_horse,
            media: self.media,
            presence: self.presence,
            profile: self.profile.clone(),
            signals: self.signals.clone(),
        };
        if self.published.as_deref() != Some(&image) {
            self.published = Some(Arc::new(image));
        }
        self.published.as_ref().expect("image published")
    }
}
