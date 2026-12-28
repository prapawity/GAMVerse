//! Legacy internal desk rename/claim notices have no map broadcast revision.
//! The current API sends offices/map instead.
use super::*;
pub struct ZoneUpdate {
    pub zone: String,
    pub name: String,
    pub owner: Option<String>,
}
pub struct PreparedZone {
    base: Bytes,
    public: PublicMap,
    map: Arc<FinishedMap>,
    change: ZoneUpdate,
    event: Bytes,
}
impl ZoneUpdate {
    pub fn prepare(self, mut public: PublicMap, mut geometry: Arc<FinishedMap>) -> Option<PreparedZone> {
        let mut body: Value = serde_json::from_slice(&public.json).ok()?;
        let zone = body
            .get_mut("config")?
            .get_mut("layout")?
            .get_mut("zones")?
            .as_array_mut()?
            .iter_mut()
            .find(|z| z["id"] == self.zone && z["kind"] == "private")?
            .as_object_mut()?;
        zone.insert("name".into(), self.name.clone().into());
        zone.remove("ownerUsername");
        if let Some(owner) = &self.owner {
            zone.insert("ownerUsername".into(), owner.clone().into());
        }
        let base = std::mem::replace(&mut public.json, serde_json::to_vec(&body).ok()?.into());
        public.event = event("office-map", body)?;
        let event = event("desk-zone-updated", json!({"zoneId":self.zone,"name":self.name,"ownerUsername":self.owner}))?;
        Arc::make_mut(&mut geometry).update_desk(&self.zone, &self.name, self.owner.clone())?;
        Some(PreparedZone { base, public, map: geometry, change: self, event })
    }
}
impl PreparedZone {
    pub fn apply(self, room: &mut crate::room::Room) -> bool {
        if self.base.as_ptr() != room.map.json.as_ptr() {
            return false;
        }
        room.map = self.public;
        let old = std::mem::replace(&mut room.world.map, self.map);
        tokio::task::spawn_blocking(move || drop(old));
        room.world.desk_updated(&self.change.zone, self.change.owner.as_deref(), crate::now_ms());
        room.broadcast();
        for line in room.seats.values().filter_map(|s| s.line.as_ref()) {
            line.bytes(self.event.clone());
        }
        true
    }
}
