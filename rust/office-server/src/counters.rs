//! Lifetime counts of work actually performed. Process-wide and label free.
use std::sync::atomic::{AtomicU64, Ordering};

pub struct Counter(AtomicU64);
impl Counter {
    const fn new() -> Self {
        Self(AtomicU64::new(0))
    }
    pub fn add(&self, amount: usize) {
        self.0.fetch_add(amount as u64, Ordering::Relaxed);
    }
    pub fn read(&self) -> u64 {
        self.0.load(Ordering::Relaxed)
    }
}
pub static MAP_PARSES: Counter = Counter::new();
pub static MAP_APPLIES: Counter = Counter::new();
pub static MAP_PATCHES: Counter = Counter::new();
pub static VEHICLE_REBUILDS: Counter = Counter::new();
pub static VEHICLE_UPDATES: Counter = Counter::new();
pub static SEAT_CANDIDATES: Counter = Counter::new();
pub static STATIONARY: Counter = Counter::new();
pub static EMPTY: Counter = Counter::new();
