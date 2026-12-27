// Only this development entrypoint records the full occupied-tick distribution.
// The production diagnostics snapshot covers a short rolling window.
import { createWriteStream, mkdtempSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { realtimeRuntimeMetrics as metrics } from "../../packages/server/src/infra/realtimeRuntimeMetrics.ts";

if (process.env.DATABASE_URL || process.env.PGDATABASE !== "gamverse_10x14_test" || process.env.PGHOST !== "postgres-dev")
  throw Error("Expected the separate village test database");

// Colyseus dev mode restores the previous developer's rooms from the working
// directory. Give this process its own directory so ticks only come from this run.
const work = mkdtempSync(join(tmpdir(), "village-realtime-"));
symlinkSync(join(process.cwd(), "migrations"), join(work, "migrations"), "dir");
process.chdir(work);

const FLUSH_MS = 1000;
const output = createWriteStream("/tmp/village-ticks.jsonl", { flags: "a", mode: 0o600 });
const record = metrics.recordTick.bind(metrics);
const batch = [];
metrics.recordTick = (durationMs, gapMs, occupied = true) => {
  record(durationMs, gapMs, occupied);
  if (occupied) batch.push([Date.now(), durationMs, gapMs ?? 0]);
};
setInterval(() => {
  if (batch.length) output.write(JSON.stringify(batch.splice(0)) + "\n");
}, FLUSH_MS).unref();

await import("../../packages/server/src/entrypoints/realtime.ts");
