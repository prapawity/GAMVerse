// Compare deterministic v4 metrics with the Rust implementation, including
// the empty window, capacity, the exact late threshold and cumulative totals.
import { writeFileSync } from "node:fs";
import { RealtimeRuntimeMetrics, RUNTIME_SAMPLE_CAPACITY, DURATION_WINDOW_MS } from "../src/infra/realtimeRuntimeMetrics.js";
let now = 0;
const metrics = new RealtimeRuntimeMetrics(() => now);
function snapshot() {
  const value = metrics.snapshot();
  return {
    instrumentationVersion: value.instrumentationVersion, tick: value.tick, replication: value.replication,
    eventLoop: value.eventLoop, counters: Object.keys(value.counters).sort(), unavailable: value.unavailable,
    fields: Object.keys(value).sort(), cpuFields: Object.keys(value.cpuUsageMicros).sort(),
  };
}
const empty = snapshot();
metrics.recordTick(9999);
for (let n = 0; n < RUNTIME_SAMPLE_CAPACITY; n++) metrics.recordTick(2, 50);
metrics.recordTick(5, 75);
metrics.recordTick(6, 165);
metrics.recordTick(0, 100, false);
metrics.recordPatchCycle(1.5);
metrics.recordOutboundFrame(12, "patch");
metrics.recordOutboundFrame(20, "snapshot");
metrics.recordOutboundFrame(5, "other");
const full = snapshot();
now += DURATION_WINDOW_MS;
const expired = snapshot();
writeFileSync(new URL("../../../rust/office-server/tests/operations.json", import.meta.url), JSON.stringify({ empty, full, expired }, null, 2) + "\n");
