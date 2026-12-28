use super::*;
impl Room {
    pub fn tick(&mut self, now_ms: u64) {
        let start = std::time::Instant::now();
        let previous = self.last_tick.replace(start);
        let occupied = !self.seats.is_empty();
        let mut expired = Vec::new();
        let mut dropped = Vec::new();
        for (id, seat) in &mut self.seats {
            if now_ms.saturating_sub(seat.checked_ms) >= ACCESS_LIMIT_MS {
                expired.push((id.clone(), line::UNCHECKED));
                continue;
            }
            if seat.line.as_ref().is_some_and(Line::consented) {
                expired.push((id.clone(), (4000, "")));
                continue;
            }
            if let Some(line) = seat.line.as_ref().filter(|line| line.gone()) {
                let traffic = *line.traffic.borrow();
                seat.disconnect(now_ms);
                self.world.drop_input(id);
                dropped.push((id.clone(), traffic));
            }
            if let Some(at) = seat.dropped_ms {
                let elapsed = now_ms.saturating_sub(at);
                if elapsed >= RETURN_WINDOW_MS {
                    expired.push((id.clone(), line::ABORT));
                } else if !seat.away && elapsed >= GRACE_MS {
                    seat.away = true;
                    self.world.away(id);
                }
            }
        }
        for (id, traffic) in dropped {
            self.report_drop(&id, &traffic, now_ms, previous.map_or(0., |prev| (start - prev).as_secs_f64() * 1000.));
        }
        for (id, reason) in expired {
            self.remove(&id, reason);
        }
        crate::actor::desks::release_invalid(self);
        self.world.tick(now_ms);
        self.world.refresh_voice(now_ms);
        crate::metrics::tick(start, previous, occupied);
        let cycle = std::time::Instant::now();
        let mut snapshot = self.world.capture();
        for (id, seat) in &mut self.seats {
            if let Some(line) = &seat.line {
                match seat.projection.frame(&mut snapshot, id) {
                    Ok(Some(frame)) => line.bytes(frame.into()),
                    Ok(None) => {}
                    Err(_) => line.close((4002, "")),
                }
            }
        }
        crate::metrics::patch(cycle);
        self.broadcast();
    }
}
