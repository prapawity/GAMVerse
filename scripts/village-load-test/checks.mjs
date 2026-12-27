import { REALTIME_TICK_INTERVAL_MS } from "../../packages/server/src/infra/realtimeRuntimeMetrics.ts";

export const TEAMS = 10;
export const MEMBERS = 14;
export const PEOPLE = TEAMS * MEMBERS;
export const SPEAKERS = 2;
export const ROUTES_PER_TEAM = SPEAKERS * (MEMBERS - 1);
export const PHASE_MS = 15 * 60 * 1000;
export const SAMPLE_MS = 5000;
const SIGNAL_BASE_HZ = 510;
const SIGNAL_STEP_HZ = 80;
const FFT_SAMPLES = 4096;
// The first decoded buffer can contain only a fraction of a wave in a
// mostly empty analyser. Fill three windows before checking its frequency.
const WARMUP_SAMPLES = 3 * FFT_SAMPLES;
const TOLERANCE_HZ = 24;
const MIN_RMS = 0.002;
const TICK_P95_LIMIT_MS = 50;
const COVERAGE_MARGIN_MS = 1500;

// Only these messages can reach the terminal. Never print HTTP bodies, cookies, grants or SDK exceptions.
export class TrialError extends Error {}
export function requireTrial(ok, label) {
  if (!ok) throw new TrialError(label);
}

const signalHz = (team, speaker) => SIGNAL_BASE_HZ + SIGNAL_STEP_HZ * (team * SPEAKERS + speaker);
export function audioPlan(team) {
  requireTrial(Number.isInteger(team) && team >= 0 && team < TEAMS, "Invalid voice team");
  return {
    peers: MEMBERS,
    fftSamples: FFT_SAMPLES,
    frequenciesHz: Array.from({ length: SPEAKERS }, (_, speaker) => signalHz(team, speaker)),
  };
}

export function distribution(values) {
  requireTrial(values.length && values.every((n) => Number.isFinite(n) && n >= 0), "Invalid distribution");
  const sorted = [...values].sort((a, b) => a - b);
  const at = (p) => sorted[Math.ceil(p * sorted.length) - 1];
  return { count: sorted.length, p50: at(0.5), p95: at(0.95), p99: at(0.99), max: at(1) };
}

export function tickReport(ticks, startMs, endMs) {
  const window = ticks.filter(([time]) => time >= startMs && time < endMs);
  const expected = (endMs - startMs) / REALTIME_TICK_INTERVAL_MS;
  requireTrial(
    expected > 0 &&
      window.length >= expected * 0.95 &&
      window.length <= expected * 1.05 &&
      window[0][0] - startMs <= COVERAGE_MARGIN_MS &&
      endMs - window.at(-1)[0] <= COVERAGE_MARGIN_MS,
    "Tick log does not cover just one occupied office for the full interval",
  );
  const durationMs = distribution(window.map(([, duration]) => duration));
  return {
    elapsedMs: endMs - startMs,
    durationMs,
    startGapMs: distribution(window.map(([, , gap]) => gap)),
    belowLimit: durationMs.p95 < TICK_P95_LIMIT_MS,
  };
}

export function checkRoster(clients) {
  requireTrial(
    clients.length === PEOPLE &&
      new Set(clients.map((c) => c.room.sessionId)).size === PEOPLE &&
      new Set(clients.map((c) => c.room.roomId)).size === 1,
    "Expected 140 distinct participants in a single office",
  );
  for (const c of clients) {
    requireTrial(!c.interrupted, "Realtime error, drop or reconnection");
    requireTrial(
      c.room.state.players.size === PEOPLE && c.self()?.presence === "online",
      "Participant missing from the office",
    );
  }
}

export function inZone(point, zone) {
  return Math.abs(point.x - zone.x) < zone.width / 2 && Math.abs(point.z - zone.z) < zone.depth / 2;
}

export function atMeeting(client) {
  return client.self()?.sittingPropId === client.seat.id && client.zoneId === client.seat.zone;
}

// Reject foreign participants even during warmup. Observe both packet flow and
// decoded samples: a subscribed silent track is not proof that voice arrived.
export function audioSnapshot(teams, previous) {
  requireTrial(teams.length === TEAMS, "Expected ten voice rooms");
  for (const room of teams) {
    requireTrial(room.outsiders === 0, "An unexpected identity entered a voice room");
    requireTrial(room.disconnects === 0 && room.reconnects === 0, "Interrupted voice connection");
  }
  const routes = new Map();
  let packets = 0;
  let quiet = 0;
  for (const [team, room] of teams.entries()) {
    if (room.members !== MEMBERS || room.connections !== MEMBERS || room.tracks.length !== ROUTES_PER_TEAM) {
      if (!previous) return null;
      throw new TrialError("Missing voice participants or tracks in team " + (team + 1));
    }
    for (const track of room.tracks) {
      const { from, to, peakHz, rms } = track;
      const key = [team, from, to].join("/");
      requireTrial(
        Number.isInteger(from) &&
          from >= 0 &&
          from < SPEAKERS &&
          Number.isInteger(to) &&
          to >= 0 &&
          to < MEMBERS &&
          from !== to &&
          !routes.has(key),
        "Unexpected or duplicate voice route",
      );
      const last = previous?.routes.get(key);
      const flowing = track.packets > (last?.packets ?? 0) && track.samples > (last?.samples ?? 0);
      const audible = Number.isFinite(rms) && rms >= MIN_RMS;
      if (!previous && (!flowing || !audible || track.samples < WARMUP_SAMPLES)) return null;
      requireTrial(flowing, "Voice delivery stopped on route " + key);
      if (!audible) {
        quiet++;
        requireTrial(!last?.quiet, "Repeated silence on route " + key);
      } else {
        const expectedHz = signalHz(team, from);
        requireTrial(
          Math.abs(peakHz - expectedHz) < TOLERANCE_HZ,
          "Wrong audio signal on route " + key + ", expected " + expectedHz + " Hz, measured " + Math.round(peakHz) + " Hz",
        );
      }
      packets += track.packets - (last?.packets ?? 0);
      routes.set(key, { packets: track.packets, samples: track.samples, quiet: !audible });
    }
  }
  return { routes, packets, quiet };
}
