use super::*;
use office_server::protocol::encode_server;
impl Room {
    pub(super) fn bind(&mut self, id: &str, line: Line, returning: bool, now_ms: u64) -> Result<(), Refusal> {
        let seat = self.seats.get_mut(id).ok_or_else(Refusal::unavailable)?;
        self.world.bind_voice(id, &seat.hash, now_ms);
        seat.bind(&self.id, id, line);
        let line = seat.line.as_ref().ok_or_else(Refusal::unavailable)?;
        let Ok(Some(full)) = seat.projection.frame(&mut self.world.capture(), id) else {
            line.close((4002, ""));
            return Err(Refusal::unavailable());
        };
        line.bytes(full.into());
        if !returning {
            line.bytes(if seat.by_http { self.map.revision.clone() } else { self.map.event.clone() });
            line.send(&json!({"type":"event","event":"map-edit-lock","payload":{"editorUsername":self.editor.as_ref().map(|(_, name)|name)}}));
            line.send(&json!({"type":"event","event":"ghost-mode-status","payload":{"sessionId":id,"enabled":false}}));
            line.bytes(self.map.app_version.clone());
        }
        crate::actor::desks::release_invalid(self);
        self.broadcast();
        Ok(())
    }

    pub(crate) fn broadcast(&mut self) {
        for (user, kind, zone) in self.world.take_room_activity() {
            self.record_location(&user, kind, Some(zone));
        }
        for (ids, frame) in self.world.take_snapshots() {
            if let Some(data) = encode_server(&frame) {
                let bytes = Bytes::from(data);
                for id in ids {
                    if let Some(line) = self.seats.get(&id).and_then(|s| s.line.as_ref()) {
                        line.bytes(bytes.clone());
                    }
                }
            } else {
                log("error", "office.snapshot.invalid", json!({}));
            }
        }
        for (user, kind, vehicle) in self.world.take_vehicle_activity() {
            self.record_location(&user, kind, Some(vehicle));
        }
        for (id, frame) in self.world.take_directed() {
            if let Some(line) = self.seats.get(&id).and_then(|s| s.line.as_ref()) {
                line.send(&frame);
            }
        }
        for frame in self.world.take_broadcasts() {
            if let Some(data) = encode_server(&frame) {
                let bytes = Bytes::from(data);
                for line in self.seats.values().filter_map(|s| s.line.as_ref()) {
                    line.bytes(bytes.clone());
                }
            } else {
                log("error", "office.frame.invalid", json!({}));
            }
        }
    }

    pub fn input(&mut self, input: Input, now_ms: u64) {
        let Input { session: id, line_id, frame } = input;
        let Some(seat) = self.seats.get_mut(&id) else { return };
        if !seat.line.as_ref().is_some_and(|line| line.id == line_id && !line.gone() && !line.consented()) {
            return;
        }
        let Some(event) = frame["event"].as_str() else { return };
        let refresh = (event == "input" && seat.refresh_activity(now_ms)).then(|| seat.user.clone());
        if event == "request-office-map" {
            if seat.request_map(now_ms)
                && let Some(line) = &seat.line
            {
                line.bytes(self.map.event.clone());
            }
        } else if event == "request-spatial-state" {
            if let Some(line) = &seat.line {
                for frame in self.world.spatial_state(&id) {
                    line.send(&frame);
                }
            }
        } else {
            for reply in self.world.event(&id, event, &frame["payload"], now_ms) {
                if let Some(line) = &seat.line {
                    line.send(&reply);
                }
            }
        }
        if event == "request-spatial-state"
            && let Some(line) = &seat.line
        {
            line.send(&json!({"type":"event", "event":"map-edit-lock", "payload":{"editorUsername":self.editor.as_ref().map(|(_, name)| name)}}));
            line.bytes(self.map.revision.clone());
            line.send(&json!({"type":"event", "event":"signal-time", "payload":{"nowMs":self.epoch_ms.saturating_add(now_ms)}}));
        }
        if let Some(user) = refresh {
            self.record(&user, "refresh");
        }
        self.broadcast();
    }
}
