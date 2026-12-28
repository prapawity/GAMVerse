//! Runtime instrumentation v4. The room records only timings, without names
//! or payloads. Sorting, process sampling and formatting run outside the actor.
mod process;
use office_server::{
    counters::*,
    world::{PAIR_CHECKS, POSSIBLE_PAIRS, TICK_INTERVAL_MS},
};
use serde_json::{Value, json};
use std::{
    collections::VecDeque,
    sync::{LazyLock, Mutex, MutexGuard, atomic::Ordering},
    time::{Duration, Instant},
};
use tokio::sync::watch;

const SAMPLE_CAPACITY: usize = 4096;
const WINDOW_MS: u64 = 10_000;
const LATE_MS: f64 = TICK_INTERVAL_MS as f64 * 1.5;
const RESOLUTION_MS: u64 = 10;
const SAMPLE_INTERVAL_MS: u64 = 5000;
const NS_PER_MS: u32 = 1_000_000;
static STARTED: LazyLock<String> = LazyLock::new(|| iso(time::OffsetDateTime::now_utc()));
static RUNTIME: LazyLock<Mutex<Runtime>> = LazyLock::new(Default::default);

pub fn iso(at: time::OffsetDateTime) -> String {
    format!(
        "{:04}-{:02}-{:02}T{:02}:{:02}:{:02}.{:03}Z",
        at.year(),
        at.month() as u8,
        at.day(),
        at.hour(),
        at.minute(),
        at.second(),
        at.nanosecond() / NS_PER_MS
    )
}
fn runtime() -> MutexGuard<'static, Runtime> {
    RUNTIME.lock().unwrap_or_else(|e| e.into_inner())
}
fn ms(d: Duration) -> f64 {
    d.as_secs_f64() * 1000.
}

#[derive(Default, Clone)]
struct Samples(VecDeque<(u64, f64)>);
impl Samples {
    fn add(&mut self, at: u64, value: f64) {
        if self.0.len() == SAMPLE_CAPACITY {
            self.0.pop_front();
        }
        self.0.push_back((at, value.max(0.)));
    }
    fn recent(&self, now: u64) -> Vec<f64> {
        let mut sorted: Vec<_> = self.0.iter().filter(|(at, _)| now.saturating_sub(*at) < WINDOW_MS).map(|(_, v)| *v).collect();
        sorted.sort_unstable_by(f64::total_cmp);
        sorted
    }
}
fn percentiles(v: &[f64]) -> Value {
    // JS writes integral millisecond values without a decimal suffix.
    let number = |v: &f64| if v.fract() == 0. { Value::from(*v as u64) } else { Value::from(*v) };
    let nth = |p: usize| (p * v.len()).div_ceil(100).checked_sub(1).and_then(|i| v.get(i)).map(number);
    json!({"sampleCount":v.len(),"p50Ms":nth(50),"p95Ms":nth(95),"p99Ms":nth(99),"maxMs":v.last().map(number)})
}
#[derive(Default, Clone)]
struct Runtime {
    ticks: u64,
    occupied: u64,
    missed: u64,
    patches: u64,
    durations: Samples,
    gaps: Samples,
    cycles: Samples,
    event_loop: Option<Value>,
}
impl Runtime {
    fn tick(&mut self, at: u64, duration: f64, gap: Option<f64>, occupied: bool) {
        self.ticks += 1;
        if !occupied {
            return;
        }
        self.occupied += 1;
        self.durations.add(at, duration);
        if let Some(gap) = gap {
            self.gaps.add(at, gap);
            self.missed += ((gap / TICK_INTERVAL_MS as f64) as u64).saturating_sub(1);
        }
    }
    fn patch(&mut self, at: u64, elapsed: f64) {
        self.patches += 1;
        self.cycles.add(at, elapsed);
    }
    fn snapshot(&self, now: u64, out: &Outbound, usage: Option<process::Usage>) -> Value {
        let gaps = self.gaps.recent(now);
        json!({
            "instrumentationVersion":4,"processStartedAtIso":*STARTED,
            "tick":{"count":self.ticks,"occupiedCount":self.occupied,"windowMs":WINDOW_MS,
                "lateCount":gaps.iter().filter(|g|**g>LATE_MS).count(),
                "duration":percentiles(&self.durations.recent(now)), "startGap":percentiles(&gaps),
                "estimatedMissedIntervals":self.missed,"expectedIntervalMs":TICK_INTERVAL_MS,"sampleCapacity":SAMPLE_CAPACITY},
            "replication":{"patchCycleCount":self.patches,"patchCycleDurationMs":percentiles(&self.cycles.recent(now)),
                "applicationFrameBytes":out.bytes,"frames":out.frames,"statePatchBytes":out.patch_bytes,
                "statePatchFrames":out.patches,"stateSnapshotBytes":out.snapshot_bytes,"stateSnapshotFrames":out.snapshots},
            "eventLoop":self.event_loop,"rssBytes":usage.map(|u|u.rss_bytes),
            "cpuUsageMicros":{"user":usage.map(|u|u.user_us),"system":usage.map(|u|u.system_us)},
            "counters":{"mapParses":MAP_PARSES.read(),"mapApplies":MAP_APPLIES.read(),"mapPropsPatches":MAP_PATCHES.read(),
                "vehicleWorldRebuilds":VEHICLE_REBUILDS.read(),"vehicleCollisionUpdates":VEHICLE_UPDATES.read(),
                "seatCandidates":SEAT_CANDIDATES.read(),"proximityPairChecks":PAIR_CHECKS.load(Ordering::Relaxed),
                "proximityPossiblePairs":POSSIBLE_PAIRS.load(Ordering::Relaxed),"stationaryTickSkips":STATIONARY.read(),
                "emptyRoomTickSkips":EMPTY.read()},
            "unavailable":{"routeQueueDepth":null,"routeSearchDurationMs":null,"networkBytes":null}
        })
    }
}

#[derive(Default, Clone, Copy)]
struct Outbound {
    bytes: u64,
    frames: u64,
    patch_bytes: u64,
    patches: u64,
    snapshot_bytes: u64,
    snapshots: u64,
}
static OUTBOUND: LazyLock<Mutex<Outbound>> = LazyLock::new(Default::default);
impl Outbound {
    fn record(&mut self, bytes: &[u8]) {
        let n = bytes.len() as u64;
        self.frames += 1;
        self.bytes += n;
        match bytes.get(1) {
            Some(2) => {
                self.snapshots += 1;
                self.snapshot_bytes += n;
            }
            Some(3) => {
                self.patches += 1;
                self.patch_bytes += n;
            }
            _ => {}
        }
    }
}
pub fn frame(bytes: &[u8]) {
    OUTBOUND.lock().unwrap_or_else(|e| e.into_inner()).record(bytes);
}
pub fn tick(started: Instant, previous: Option<Instant>, occupied: bool) {
    let gap = previous.map(|t| ms(started.saturating_duration_since(t)));
    let duration = ms(started.elapsed());
    runtime().tick(crate::now_ms(), duration, gap, occupied);
}
pub fn patch(started: Instant) {
    let elapsed = ms(started.elapsed());
    runtime().patch(crate::now_ms(), elapsed);
}

pub async fn snapshot() -> Value {
    let metrics = runtime().clone();
    let frames = *OUTBOUND.lock().unwrap_or_else(|e| e.into_inner());
    metrics.snapshot(crate::now_ms(), &frames, process::sample().await)
}

// Node's eventLoop histogram samples elapsed time between timer wakes,
// including the resolution itself. Tokio can skip delayed wakes too.
pub fn start(mut stop: watch::Receiver<bool>) {
    LazyLock::force(&STARTED);
    tokio::spawn(async move {
        let mut began = Instant::now();
        let mut last = began;
        let mut values = Vec::with_capacity((SAMPLE_INTERVAL_MS / RESOLUTION_MS) as usize);
        let mut timer = tokio::time::interval(Duration::from_millis(RESOLUTION_MS));
        timer.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
        timer.tick().await;
        loop {
            tokio::select! {
                _=stop.changed()=>break,
                _=timer.tick()=>{
                    let now=Instant::now();
                    values.push(ms(now-last));
                    last=now;
                    if now-began >= Duration::from_millis(SAMPLE_INTERVAL_MS) {
                        values.sort_unstable_by(f64::total_cmp);
                        let mut summary=percentiles(&values);
                        if let Some(obj)=summary.as_object_mut(){obj.remove("sampleCount");}
                        summary["resolutionMs"]=RESOLUTION_MS.into();
                        summary["sampleWindowMs"]=ms(now-began).into();
                        runtime().event_loop=Some(summary);
                        values.clear();
                        began=now;
                    }
                }
            }
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    fn keys(value: &Value) -> Vec<&str> {
        let mut keys: Vec<_> = value.as_object().unwrap().keys().map(String::as_str).collect();
        keys.sort_unstable();
        keys
    }
    #[test]
    fn field_names_windows_and_counts_match_node() {
        let cases: Value = serde_json::from_str(include_str!("../tests/operations.json")).unwrap();
        let check = |name: &str, now: u64, r: &Runtime, o: &Outbound| {
            let actual = r.snapshot(now, o, None);
            assert_eq!(json!(keys(&actual)), cases[name]["fields"]);
            assert_eq!(json!(keys(&actual["counters"])), cases[name]["counters"]);
            assert_eq!(json!(keys(&actual["cpuUsageMicros"])), cases[name]["cpuFields"]);
            for field in ["instrumentationVersion", "tick", "replication", "unavailable", "eventLoop"] {
                assert_eq!(actual[field], cases[name][field], "{name} {field}");
            }
        };
        let mut r = Runtime::default();
        let mut o = Outbound::default();
        check("empty", 0, &r, &o);
        r.tick(0, 9999., None, true);
        for _ in 0..SAMPLE_CAPACITY {
            r.tick(0, 2., Some(50.), true);
        }
        r.tick(0, 5., Some(75.), true);
        r.tick(0, 6., Some(165.), true);
        r.tick(0, 0., Some(100.), false);
        r.patch(0, 1.5);
        o.record(&[3; 12]);
        o.record(&[2; 20]);
        o.record(&[1; 5]);
        check("full", 0, &r, &o);
        check("expired", WINDOW_MS, &r, &o);
    }
}
