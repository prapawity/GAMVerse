use std::collections::{BTreeMap, BTreeSet};
const REPORT_WINDOW_MS: u64 = 3_600_000;
const COUNT_WINDOW_MS: u64 = 86_400_000;
#[derive(Default)]
pub(super) struct Reports {
    windows: BTreeMap<(String, bool), (u64, usize)>,
    counted: BTreeMap<String, (u64, BTreeSet<String>, bool)>,
    next_sweep_ms: u64,
}
impl Reports {
    pub fn limit(&mut self, user: &str, check: bool, now: u64) -> u64 {
        if now >= self.next_sweep_ms {
            self.next_sweep_ms = now + 60_000;
            self.windows.retain(|(_, check), (start, _)| now.saturating_sub(*start) < if *check { 60_000 } else { REPORT_WINDOW_MS });
            self.counted.retain(|_, (start, _, _)| now.saturating_sub(*start) < COUNT_WINDOW_MS);
        }
        let window = if check { 60_000 } else { REPORT_WINDOW_MS };
        let max = if check { 3 } else { 6 };
        let entry = self.windows.entry((user.into(), check)).or_insert((now, 0));
        if now.saturating_sub(entry.0) >= window {
            *entry = (now, 0);
        }
        if entry.1 >= max {
            return (entry.0 + window - now).div_ceil(1000).max(1);
        }
        entry.1 += 1;
        0
    }
    pub fn count(&mut self, user: &str, reason: &str, now: u64) -> Option<bool> {
        self.counted.retain(|_, (start, _, _)| now.saturating_sub(*start) < COUNT_WINDOW_MS);
        let entry = self.counted.entry(user.into()).or_insert((now, BTreeSet::new(), false));
        if !entry.1.insert(reason.into()) {
            return None;
        }
        let first = !entry.2;
        entry.2 = true;
        Some(first)
    }
    pub fn undo(&mut self, user: &str, reason: &str, first: bool) {
        if let Some(entry) = self.counted.get_mut(user) {
            entry.1.remove(reason);
            if first {
                entry.2 = false;
            }
        }
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn failed_report_can_count_again_and_user_windows_are_independent() {
        let mut reports = Reports::default();
        assert_eq!(reports.count("alice", "blocked", 0), Some(true));
        assert_eq!(reports.count("alice", "blocked", 1), None);
        reports.undo("alice", "blocked", true);
        assert_eq!(reports.count("alice", "blocked", 2), Some(true));
        assert_eq!(reports.count("alice", "no-answer", 2), Some(false));
        for _ in 0..3 {
            assert_eq!(reports.limit("alice", true, 0), 0);
        }
        assert_eq!(reports.limit("alice", true, 1), 60);
        assert_eq!(reports.limit("bob", true, 1), 0);
        assert_eq!(reports.limit("alice", true, 60_000), 0);
        assert_eq!(reports.count("alice", "blocked", 60_000 + COUNT_WINDOW_MS), Some(true));
    }
}
