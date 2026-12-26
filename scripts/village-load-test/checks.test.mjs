import assert from "node:assert/strict";
import test from "node:test";
import { atMeeting, audioPlan, audioSnapshot, checkRoster, distribution, tickReport } from "./checks.mjs";
import { measureStep, nextWave } from "./activity.mjs";
import { village } from "./office.mjs";

test("a stop acknowledgement alone never counts as a replicated movement", async () => {
  let listener;
  const state = { x: 1, lastMoveSeq: 0 };
  const onStateChange = (callback) => {
    listener = callback;
  };
  onStateChange.remove = (callback) => {
    if (listener === callback) listener = undefined;
  };
  const inputs = [];
  const room = {
    onStateChange,
    send(type, input) {
      assert.equal(type, "input");
      inputs.push(input);
      state.lastMoveSeq = input.moveSeq;
      listener();
      if (input.x === 0) {
        setTimeout(() => {
          state.x += 0.3;
          listener?.();
        }, 15);
      }
    },
  };
  const elapsed = await measureStep({ self: () => state, seq: 0, room, spot: { x: 1, z: 0 } });
  assert.equal(state.x, 1.3);
  assert.ok(elapsed > 0);
  assert.deepEqual(
    inputs.map((i) => i.moveSeq),
    [1, 2],
  );
  assert.ok(inputs[0].x > 0 && inputs[1].x === 0);
  assert.equal(listener, undefined);
});

const teamAudio = (count = 100) =>
  Array.from({ length: 10 }, (_, team) => ({
    outsiders: 0,
    connections: 14,
    members: 14,
    disconnects: 0,
    reconnects: 0,
    tracks: [0, 1].flatMap((from) =>
      Array.from({ length: 14 }, (_, to) => ({
        from,
        to,
        packets: count,
        samples: count * 960,
        rms: 0.07,
        peakHz: 510 + 80 * (2 * team + from),
      })).filter((track) => track.to !== from),
    ),
  }));

test("ten rooms require both directions for each of 13 listeners per speaker", () => {
  const first = audioSnapshot(teamAudio());
  const next = audioSnapshot(teamAudio(300), first);
  assert.equal(next.routes.size, 260);
  assert.equal(next.packets, 260 * 200);
  assert.equal(next.quiet, 0);
  const short = teamAudio(200);
  short[9].tracks.pop();
  assert.equal(audioSnapshot(short), null);
  assert.throws(() => audioSnapshot(short, first), /Missing/);
  const duplicate = teamAudio(200);
  duplicate[0].tracks[0] = duplicate[0].tracks[1];
  assert.throws(() => audioSnapshot(duplicate, first), /duplicate/);
});

test("wait for full audio windows before judging a tone, but reject outsiders from the first observation", () => {
  assert.equal(new Set(Array.from({ length: 10 }, (_, i) => audioPlan(i).frequenciesHz).flat()).size, 20);
  assert.throws(() => audioPlan(10), /team/);
  const teams = teamAudio();
  const track = teams[1].tracks[13];
  Object.assign(track, { peakHz: 691.4, rms: 0.0046, samples: 1440, packets: 1 });
  assert.equal(audioSnapshot(teams), null);
  teams[9].outsiders = 1;
  assert.throws(() => audioSnapshot(teams), /identity/);
  teams[9].outsiders = 0;
  Object.assign(track, { peakHz: 510, samples: 96000, packets: 100 });
  assert.throws(() => audioSnapshot(teams), /Wrong audio/);
});

test("a foreign identity, wrong tone, interrupted session or stale receiver fails the run", () => {
  const first = audioSnapshot(teamAudio());
  for (const patch of [{ outsiders: 1 }, { disconnects: 1 }, { reconnects: 1 }, { connections: 13 }, { members: 13 }]) {
    const next = teamAudio(200);
    Object.assign(next[7], patch);
    assert.throws(() => audioSnapshot(next, first));
  }
  for (const patch of [{ peakHz: 510 }, { from: -1 }, { to: 14 }, { packets: 100 }, { samples: 96000 }]) {
    const next = teamAudio(200);
    Object.assign(next[9].tracks[0], patch);
    assert.throws(() => audioSnapshot(next, first));
  }
});

test("packets alone do not prove a decoded signal, and two quiet readings fail", () => {
  const first = audioSnapshot(teamAudio());
  const silent = teamAudio(200);
  silent[3].tracks[2].rms = 0;
  assert.equal(audioSnapshot(silent), null);
  const quiet = audioSnapshot(silent, first);
  assert.equal(quiet.quiet, 1);
  const stillSilent = teamAudio(300);
  stillSilent[3].tracks[2].rms = 0;
  assert.throws(() => audioSnapshot(stillSilent, quiet), /silence/);
  assert.equal(audioSnapshot(teamAudio(300), quiet).quiet, 0);
});

test("p95 uses whole occupied intervals, separates start gaps, and rejects incomplete windows", () => {
  const ticks = Array.from({ length: 200 }, (_, i) => [i * 50, i < 190 ? 49.99 : 100, 51]);
  assert.equal(distribution(ticks.map((t) => t[1])).p95, 49.99);
  const full = tickReport([[-1, 100, 51], ...ticks, [10000, 100, 51]], 0, 10000);
  assert.equal(full.durationMs.count, 200);
  assert.equal(full.startGapMs.p95, 51);
  assert.equal(full.belowLimit, true);
  ticks[0][1] = 50;
  assert.equal(tickReport(ticks, 0, 10000).belowLimit, false);
  assert.throws(() => tickReport(ticks.slice(40), 0, 10000), /Tick log/);
  assert.throws(() => tickReport([...ticks, ...ticks], 0, 10000), /Tick log/);
});

test("all sessions must remain together, online, seated in their own voice zone", () => {
  const clients = Array.from({ length: 140 }, (_, i) => ({
    room: { roomId: "trial", sessionId: "member" + i, state: { players: { size: 140 } } },
    self: () => ({ presence: "online", sittingPropId: "seat" + i }),
    seat: { id: "seat" + i, zone: "room" + Math.floor(i / 14) },
    zoneId: "room" + Math.floor(i / 14),
  }));
  checkRoster(clients);
  assert.ok(clients.every(atMeeting));
  const last = clients.at(-1);
  last.zoneId = "lobby";
  assert.equal(atMeeting(last), false);
  last.interrupted = true;
  assert.throws(() => checkRoster(clients), /drop/);
  last.interrupted = false;
  last.room.roomId = "different instance";
  assert.throws(() => checkRoster(clients), /single office/);
});

test("the generated map has 140 distinct seats and can gather a crowd without targeting occupied lanes", () => {
  const { lanes, seats } = village();
  assert.equal(new Set(seats.map((s) => s.id)).size, 140);
  assert.equal(new Set(seats.map((s) => s.zone)).size, 10);
  const clients = lanes.slice(0, 140).map((spot) => ({
    spot,
    self() {
      return this.spot;
    },
  }));
  const pending = new Set(clients);
  const destinations = new Set();
  while (pending.size) {
    const group = nextWave(clients, pending, lanes);
    assert.ok(group.length > 0);
    const occupied = new Set(clients.map((c) => c.spot));
    for (const [c, spot] of group) {
      assert.equal(occupied.has(spot), false);
      assert.ok(pending.delete(c));
      destinations.add(spot);
      c.spot = spot;
    }
  }
  assert.equal(new Set(clients.map((c) => c.spot)).size, 140);
  assert.equal(destinations.size, 140);
});
