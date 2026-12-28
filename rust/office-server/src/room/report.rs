//! Match the session log fields without logging a frame, ticket or identity token.
use super::*;
impl Room {
    pub(super) fn session_fields(&self, id: &str, user: &str, code: Option<u16>) -> Value {
        let mut fields = json!({"roomId":self.id,"officeId":self.office.to_string(),"sessionId":id,"username":user,
            "clientCount":self.seats.values().filter(|s|s.line.is_some()).count()});
        if let Some(code) = code {
            fields["code"] = code.into();
        }
        fields
    }
    pub(super) fn report_drop(&self, id: &str, stats: &line::Traffic, now: u64, gap_ms: f64) {
        let Some(seat) = self.seats.get(id) else { return };
        let mut fields = self.session_fields(id, &seat.user, Some(stats.code));
        fields["messageCount"] = stats.count.into();
        fields["messageCountResetsAtMs"] = self.epoch_ms.saturating_add(stats.reset_ms).into();
        fields["lastMessageTimeMs"] = stats.last_ms.map(|v| self.epoch_ms.saturating_add(v)).into();
        fields["roomClockTimeMs"] = self.epoch_ms.saturating_add(now).into();
        fields["roomClockDeltaMs"] = gap_ms.into();
        fields["messageLimitPerSecond"] = crate::admission::MAX_MESSAGES_PER_SECOND.into();
        fields["rateLimitExceeded"] = (stats.count > crate::admission::MAX_MESSAGES_PER_SECOND).into();
        log("info", "office.client.dropped", fields);
    }
}
