import { setTimeout as wait } from "node:timers/promises";
import {
  TEAMS,
  MEMBERS,
  SAMPLE_MS,
  PEOPLE,
  TrialError,
  atMeeting,
  audioSnapshot,
  checkRoster,
  distribution,
  inZone,
  requireTrial,
} from "./checks.mjs";
import { until } from "./office.mjs";
import { PERSON_SPACING_M } from "../../packages/server/src/offices/journeySearch.ts";

const ARRIVAL_LIMIT_MS = 120000;
const ACK_LIMIT_MS = 5000;
const ARRIVAL_DISTANCE_M = 0.08;
const PULSE_INTERVAL_MS = 1000;
const PRESS_MS = 300;
const INPUT_STRENGTH = 0.5;
const POSITION_EPSILON_M = 0.02;
const WARMUP_LIMIT_MS = 45000;
const PROGRESS_MS = 60000;

// Some of the 140 initial spawn points are already inside the square. The
// server may redirect a walk to an occupied spot. Clear those lanes first.
export function nextWave(clients, pending, lanes) {
  const blocked = new Set();
  const vacant = lanes.filter((spot) => {
    const near = clients.filter((c) => Math.hypot(c.self().x - spot.x, c.self().z - spot.z) < PERSON_SPACING_M);
    for (const c of near) blocked.add(c);
    return !near.length;
  });
  requireTrial(vacant.length, "No free walking lanes in the square");
  const waiting = [...pending].sort((a, b) => Number(blocked.has(b)) - Number(blocked.has(a)));
  return waiting.slice(0, vacant.length).map((c, i) => [c, vacant[i]]);
}

export async function gather(clients, lanes) {
  const pending = new Set(clients);
  const times = [];
  while (pending.size) {
    const group = nextWave(clients, pending, lanes);
    for (const [c, spot] of group) {
      c.spot = spot;
      pending.delete(c);
    }
    times.push(
      ...(await travel(
        clients,
        group.map(([c]) => c),
        false,
      )),
    );
    console.log("Square arrivals", times.length);
  }
  return distribution(times);
}

export async function takeSeats(clients) {
  return distribution(await travel(clients, clients, true));
}

async function travel(clients, group, toMeeting) {
  checkRoster(clients);
  const times = new Map();
  const start = performance.now();
  let nextLog = PROGRESS_MS / 2;
  for (const c of group) {
    c.travel = "";
    if (toMeeting) c.room.send("sit", { seatId: c.seat.id });
    else c.room.send("auto-move", c.spot);
  }
  await until(
    () => {
      checkRoster(clients);
      if (performance.now() - start >= nextLog) {
        const remaining = group.filter((c) => !times.has(c));
        console.log(
          "Travel pending",
          remaining.length,
          "of",
          group.length,
          "server arrivals",
          group.filter((c) => c.travel === "arrived").length,
        );
        nextLog += PROGRESS_MS / 2;
      }
      for (const c of group) {
        if (["blocked", "unreachable", "cancelled"].includes(c.travel))
          throw new TrialError("Travel interrupted for participant " + clients.indexOf(c) + ", arrived " + times.size);
        const arrived = toMeeting
          ? atMeeting(c)
          : c.travel === "arrived" && Math.hypot(c.self().x - c.spot.x, c.self().z - c.spot.z) < ARRIVAL_DISTANCE_M;
        if (arrived && !times.has(c)) times.set(c, performance.now() - start);
      }
      return times.size === group.length;
    },
    ARRIVAL_LIMIT_MS,
    toMeeting ? "all meeting seats" : "the town square",
  );
  return [...times.values()];
}

// Measure input to the first replicated change in position, not just acceptance of a sequence number.
export async function measureStep(c) {
  const x = c.self().x;
  const direction = x <= c.spot.x ? 1 : -1;
  const seq = ++c.seq;
  const started = performance.now();
  let delay;
  const observe = () => {
    if (delay === undefined && c.self()?.lastMoveSeq >= seq && (c.self().x - x) * direction > POSITION_EPSILON_M)
      delay = performance.now() - started;
  };
  c.room.onStateChange(observe);
  try {
    // Hold the direction for several simulation ticks. Half strength keeps
    // the walk in a short lane without changing the server's movement rules.
    c.room.send("input", { x: direction * INPUT_STRENGTH, z: 0, moveSeq: seq });
    await wait(PRESS_MS);
    c.room.send("input", { x: 0, z: 0, moveSeq: ++c.seq });
    await until(
      () => c.self()?.lastMoveSeq === c.seq && delay !== undefined,
      ACK_LIMIT_MS,
      "position change and stop at " + c.spot.x + "," + c.spot.z + " for movement " + seq,
    );
    return delay;
  } finally {
    c.room.onStateChange.remove(observe);
  }
}

function monitor(clients, inPlace, label) {
  checkRoster(clients);
  requireTrial(clients.every(inPlace), "A participant left " + label);
}

export async function walk(clients, square, durationMs) {
  const here = (c) => inZone(c.self(), square) && !c.self().sittingPropId;
  monitor(clients, here, "the square");
  const started = performance.now();
  const times = [];
  let nextLog = PROGRESS_MS;
  let group = 0;
  while (performance.now() - started < durationMs) {
    const before = performance.now();
    const batch = clients.slice(group * MEMBERS, (group + 1) * MEMBERS);
    times.push(...(await Promise.all(batch.map(measureStep))));
    group = (group + 1) % TEAMS;
    await wait(Math.max(0, PULSE_INTERVAL_MS - (performance.now() - before)));
    monitor(clients, here, "the square");
    if (performance.now() - started >= nextLog) {
      console.log("Square seconds", nextLog / 1000, "movement replies", times.length);
      nextLog += PROGRESS_MS;
    }
  }
  requireTrial(times.length >= PEOPLE, "Every participant must move");
  return distribution(times);
}

export async function joinAudio(clients, lab) {
  const names = new Set();
  for (let team = 0; team < TEAMS; team++) {
    monitor(clients, atMeeting, "their meeting seat");
    const group = clients.slice(team * MEMBERS, (team + 1) * MEMBERS);
    const grants = await Promise.all(group.map((c) => c.grant()));
    const name = grants[0].roomName;
    requireTrial(name && !names.has(name) && grants.every((g) => g.roomName === name), "Overlapping meeting grants");
    names.add(name);
    await lab.connect(team, grants);
    console.log("Voice rooms connected", names.size);
  }
  await lab.publish();
  console.log("Published two signals per team");
  let initial;
  let reportAt = performance.now() + SAMPLE_MS;
  await until(
    async () => {
      const teams = await lab.sample();
      initial = audioSnapshot(teams);
      if (!initial && performance.now() >= reportAt) {
        console.log(
          "Voice warmup by team (members/tracks/packets/samples/signal)",
          teams
            .map((t) =>
              [
                t.members,
                t.tracks.length,
                t.tracks.filter((r) => r.packets > 0).length,
                t.tracks.filter((r) => r.samples > 0).length,
                t.tracks.filter((r) => r.rms > 0).length,
              ].join("/"),
            )
            .join(" "),
        );
        reportAt += SAMPLE_MS;
      }
      if (!initial) await wait(350);
      return initial;
    },
    WARMUP_LIMIT_MS,
    "all voice routes",
  );
  return initial;
}

export async function listen(clients, lab, initial, durationMs) {
  const started = performance.now();
  let previous = initial;
  let packets = 0;
  let quiet = 0;
  const intervals = [];
  let lastCheck = started;
  for (let next = SAMPLE_MS; next <= durationMs; next += SAMPLE_MS) {
    const deadline = started + next;
    while (performance.now() < deadline) {
      monitor(clients, atMeeting, "their meeting seat");
      await wait(Math.max(0, Math.min(PULSE_INTERVAL_MS, deadline - performance.now())));
    }
    monitor(clients, atMeeting, "their meeting seat");
    const current = audioSnapshot(await lab.sample(), previous);
    const now = performance.now();
    intervals.push(now - lastCheck);
    lastCheck = now;
    packets += current.packets;
    quiet += current.quiet;
    previous = current;
    if (next % PROGRESS_MS === 0)
      console.log("Meeting seconds", next / 1000, "received packets", packets, "quiet snapshots", quiet);
  }
  monitor(clients, atMeeting, "their meeting seat");
  requireTrial(
    performance.now() - started >= durationMs && intervals.length === durationMs / SAMPLE_MS,
    "Incomplete meeting",
  );
  return { routes: previous.routes.size, packets, quiet, intervalMs: distribution(intervals) };
}
