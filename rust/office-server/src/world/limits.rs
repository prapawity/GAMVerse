/// The reference desk travel limiter. No slice 1 client event teleports a person.
#[derive(Default)]
pub struct TeleportLimiter {
    state: Option<(f64, u64)>,
}
const TELEPORT_BURST_COUNT: f64 = 8.0;
const TELEPORTS_PER_SECOND_COUNT: f64 = 4.0;
impl TeleportLimiter {
    pub fn admit(&mut self, now_ms: u64) -> bool {
        let (left, at_ms) = self.state.unwrap_or((TELEPORT_BURST_COUNT, now_ms));
        let left = (left + now_ms.saturating_sub(at_ms) as f64 / 1000.0 * TELEPORTS_PER_SECOND_COUNT).min(TELEPORT_BURST_COUNT);
        self.state = Some((if left >= 1.0 { left - 1.0 } else { left }, now_ms));
        left >= 1.0
    }
}
