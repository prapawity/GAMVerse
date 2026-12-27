import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { setTimeout as wait } from "node:timers/promises";
import { gather, joinAudio, listen, takeSeats, walk } from "./activity.mjs";
import { PHASE_MS, PEOPLE, TEAMS, TrialError, checkRoster, requireTrial, tickReport } from "./checks.mjs";
import { fillOffice, village } from "./office.mjs";
import { openVoiceLab } from "./voice.mjs";

const STACK = fileURLToPath(new URL("./stack.sh", import.meta.url));
const SMOKE_MS = 30000;
const FLUSH_MS = 1800;
const LOG_LIMIT_BYTES = 32 * 1024 * 1024;
const SHUTDOWN_MS = 30000;
const RUN_OVERHEAD_LIMIT_MS = 10 * 60 * 1000;
const stack = (command) =>
  execFileSync("sh", [STACK, command], { encoding: "utf8", maxBuffer: LOG_LIMIT_BYTES, timeout: 20000 });

async function run(mode) {
  requireTrial(mode === "smoke" || mode === "run", "Choose smoke or run");
  const durationMs = mode === "run" ? PHASE_MS : SMOKE_MS;
  stack("check");
  console.log("Local test", mode, "participants", PEOPLE, "seconds per phase", durationMs / 1000);
  const target = village();
  const clients = [];
  const lab = await openVoiceLab(TEAMS);
  try {
    await fillOffice(target, clients);
    const gatherMs = await gather(clients, target.lanes);
    const squareStart = Date.now();
    const movementMs = await walk(clients, target.square, durationMs);
    const transferStart = Date.now();
    console.log("Square complete, movement p95 (ms)", movementMs.p95);
    const seatsMs = await takeSeats(clients);
    console.log("Meeting arrivals", seatsMs.count);
    const initial = await joinAudio(clients, lab);
    const meetingStart = Date.now();
    console.log("Meeting start, audio routes", initial.routes.size);
    const voice = await listen(clients, lab, initial, durationMs);
    const end = Date.now();
    await wait(FLUSH_MS);
    checkRoster(clients);
    const batches = stack("ticks")
      .trim()
      .split("\n")
      .flatMap((line) => JSON.parse(line));
    const square = tickReport(batches, squareStart, transferStart);
    const transfer = tickReport(batches, transferStart, meetingStart);
    const meeting = tickReport(batches, meetingStart, end);
    console.log(
      JSON.stringify(
        {
          mode,
          participants: clients.length,
          startUtc: new Date(squareStart).toISOString(),
          gatherMs,
          movementMs,
          seatsMs,
          square,
          transfer,
          meeting,
          voice,
          interruptions: 0,
          outsiders: 0,
        },
        null,
        2,
      ),
    );
    requireTrial(square.belowLimit && transfer.belowLimit && meeting.belowLimit, "p95 tick exceeded target");
    console.log(mode === "run" ? "Full village trial passed" : "Smoke test passed. Not a full trial.");
  } catch (error) {
    console.error(error instanceof TrialError ? error.message : "Trial interrupted by a browser or service error");
    process.exitCode = 1;
  } finally {
    const timer = setTimeout(() => {
      console.error("Local clients did not close");
      process.exit(1);
    }, SHUTDOWN_MS);
    try {
      await lab.close();
      console.log("Voice test closed");
    } finally {
      const closed = await Promise.allSettled(clients.map((c) => c.room.leave()));
      clearTimeout(timer);
      requireTrial(
        closed.every((c) => c.status === "fulfilled"),
        "Realtime shutdown failed",
      );
      console.log("Office test closed");
    }
  }
}

const limit = setTimeout(
  () => {
    console.error("Local trial timed out");
    process.exit(1);
  },
  2 * PHASE_MS + RUN_OVERHEAD_LIMIT_MS,
);
limit.unref();
try {
  await run(process.argv[2]);
} catch (error) {
  console.error(
    error instanceof TrialError ? error.message : "The test stack or browser failed. Check local services and dependencies.",
  );
  process.exitCode = 1;
} finally {
  clearTimeout(limit);
}
