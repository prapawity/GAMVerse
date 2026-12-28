//! v1 field masks and values in protocol::state::FIELDS order. The slot and
//! session id belong to the observer. This byte slice is shared across slots.
use super::person::Image;

#[derive(Default)]
struct Fields {
    mask: u64,
    bytes: Vec<u8>,
}

impl Fields {
    fn put(&mut self, index: u32, bytes: &[u8]) {
        if self.mask == 0 {
            self.bytes.reserve(32);
            self.bytes.extend([0; 5]);
        }
        self.mask |= 1 << index;
        self.bytes.extend_from_slice(bytes);
    }
    fn string(&mut self, index: u32, s: &str) {
        self.put(index, &(s.len() as u16).to_le_bytes());
        self.bytes.extend_from_slice(s.as_bytes());
    }
    fn finish(mut self) -> Vec<u8> {
        if self.mask == 0 {
            return self.bytes;
        }
        if self.mask < 0x80 {
            self.bytes.drain(..4);
            self.bytes[0] = self.mask as u8;
        } else {
            self.bytes[0] = self.mask as u8 | 0x80;
            self.bytes[1..5].copy_from_slice(&((self.mask >> 7) as u32).to_le_bytes());
        }
        self.bytes
    }
}

pub(super) fn encode(before: Option<&Image>, was_detailed: bool, now: &Image, detailed: bool) -> Vec<u8> {
    let mut out = Fields::default();
    // On promotion all seven private fields are mandatory, even unchanged zeros.
    let prior = before.filter(|_| was_detailed);
    if detailed {
        if prior.is_none_or(|p| p.pose.x != now.pose.x) {
            out.put(0, &now.pose.x.to_le_bytes());
        }
        if prior.is_none_or(|p| p.pose.z != now.pose.z) {
            out.put(1, &now.pose.z.to_le_bytes());
        }
        if prior.is_none_or(|p| p.pose.rotation != now.pose.rotation) {
            out.put(2, &now.pose.rotation.to_le_bytes());
        }
        if prior.is_none_or(|p| p.last_move_seq != now.last_move_seq) {
            out.put(3, &now.last_move_seq.to_le_bytes());
        }
    }
    if before.is_none_or(|p| p.marker.x != now.marker.x) {
        out.put(4, &now.marker.x.to_le_bytes());
    }
    if before.is_none_or(|p| p.marker.z != now.marker.z) {
        out.put(5, &now.marker.z.to_le_bytes());
    }
    if before.is_none_or(|p| p.marker.rotation != now.marker.rotation) {
        out.put(6, &now.marker.rotation.to_le_bytes());
    }
    if before.is_none() || was_detailed != detailed {
        out.put(7, &[detailed.into()]);
    }
    if detailed {
        if prior.is_none_or(|p| p.vehicle.x != now.vehicle.x) {
            out.put(8, &now.vehicle.x.to_le_bytes());
        }
        if prior.is_none_or(|p| p.vehicle.z != now.vehicle.z) {
            out.put(9, &now.vehicle.z.to_le_bytes());
        }
        if prior.is_none_or(|p| p.vehicle.rotation != now.vehicle.rotation) {
            out.put(10, &now.vehicle.rotation.to_le_bytes());
        }
    }
    if before.is_some_and(|p| {
        std::sync::Arc::ptr_eq(&p.profile, &now.profile)
            && p.media == now.media
            && p.presence == now.presence
            && p.riding_horse == now.riding_horse
            && p.mount == now.mount
            && p.sitting == now.sitting
            && p.world_version == now.world_version
    }) {
        return out.finish();
    }
    // Deferred features stay at their v1 defaults for the whole session.
    let profile = &now.profile;
    let old = before.map(|p| &p.profile);
    if before.is_none_or(|p| p.world_version != now.world_version) {
        out.put(11, &[now.world_version]);
    }
    if old.is_none_or(|p| p.display_name != profile.display_name) {
        out.string(12, &profile.display_name);
    }
    if old.is_none_or(|p| p.username != profile.username) {
        out.string(13, &profile.username);
    }
    if old.is_none_or(|p| p.character_id != profile.character_id) {
        out.string(14, &profile.character_id);
    }
    if before.is_none() {
        out.string(15, ""); // petId
    }
    if before.is_none_or(|p| p.mount.vehicle != now.mount.vehicle) {
        out.string(16, now.mount.vehicle.as_deref().unwrap_or_default());
        out.string(17, if now.mount.driving() { "manual" } else { "" });
    }
    if before.is_none_or(|p| p.mount.prop != now.mount.prop) {
        out.string(18, now.mount.prop.as_deref().unwrap_or_default());
    }
    if before.is_none_or(|p| p.sitting != now.sitting) {
        out.string(19, now.sitting.as_deref().unwrap_or_default());
    }
    if before.is_none() {
        out.put(20, &[0]); // dancing
        out.put(21, &[0]); // handRaised
        out.string(22, ""); // weaponId
    }
    if old.is_none_or(|p| p.status != profile.status) {
        out.string(23, &profile.status);
    }
    if before.is_none_or(|p| p.presence != now.presence) {
        out.string(24, now.presence);
    }
    for (index, active) in now.media.iter().enumerate() {
        if before.is_none_or(|previous| previous.media[index] != *active) {
            out.put(25 + index as u32, &[(*active).into()]);
        }
    }
    if old.is_none_or(|p| p.is_maintainer != profile.is_maintainer) {
        out.put(28, &[profile.is_maintainer.into()]);
    }
    if old.is_none_or(|p| p.custom_status_text != profile.custom_status_text) {
        out.string(29, &profile.custom_status_text);
    }
    if old.is_none_or(|p| p.custom_status_emoji != profile.custom_status_emoji) {
        out.string(30, &profile.custom_status_emoji);
    }
    if old.is_none_or(|p| p.custom_status_expires_at_ms != profile.custom_status_expires_at_ms) {
        out.put(31, &profile.custom_status_expires_at_ms.to_le_bytes());
    }
    if before.is_none() {
        out.put(32, &[0]); // rollingChair
        out.string(33, ""); // gestureId
        out.put(34, &0_f64.to_le_bytes()); // gestureStartedAtMs
        out.string(35, ""); // handThingId
    }
    if before.is_none_or(|p| p.riding_horse != now.riding_horse) {
        out.put(36, &[now.riding_horse.into()]);
    }
    out.finish()
}
