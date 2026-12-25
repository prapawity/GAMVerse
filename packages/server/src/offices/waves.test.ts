import assert from "node:assert/strict";
import test from "node:test";
import { Waves } from "./waves.js";

function office(status = "available", presence = "online") {
  const players = new Map([["a", { displayName: "Ann", presence: "online", status: "available" }], ["b", { displayName: "Ben", presence, status }]]);
  const sent: [string, string, Record<string, unknown>][] = [];
  let at = 5_000;
  const waves = new Waves({ player: (id) => players.get(id), username: (id) => ({ a: "ann.k", b: "ben.t" })[id], send: (id, event, payload) => { sent.push([id, event, payload as Record<string, unknown>]); } }, () => at);
  return { waves, sent, later: (ms: number) => { at += ms; } };
}

test("the sender of a wave to somebody busy or away reads that it waits, and the wave is still passed on", () => {
  for (const status of ["do-not-disturb", "in-meeting", "away"]) {
    const { waves, sent } = office(status);
    waves.wave("a", { targetSessionId: "b" });
    assert.deepEqual(sent, [["b", "wave-notification", { senderSessionId: "a", senderUsername: "ann.k", senderName: "Ann" }], ["a", "wave-status", { status: "waiting", targetName: "Ben" }]], status);
  }
  const free = office();
  free.waves.wave("a", { targetSessionId: "b" });
  assert.equal(free.sent[1]![2].status, "sent");
});

test("nobody is told that a wave arrived when the other person has left", () => {
  const gone = office("available", "reconnecting");
  gone.waves.wave("a", { targetSessionId: "b" });
  gone.later(1_000);
  gone.waves.wave("a", { targetSessionId: "nobody" });
  assert.deepEqual(gone.sent, [["a", "wave-status", { status: "not-here", targetName: "Ben" }], ["a", "wave-status", { status: "not-here", targetName: null }]]);
});

test("waving is not a siren, and nobody waves at themselves", () => {
  const { waves, sent, later } = office();
  waves.wave("a", { targetSessionId: "b" }); waves.wave("a", { targetSessionId: "b" });
  assert.equal(sent.length, 2);
  later(1_000); waves.wave("a", { targetSessionId: "b" });
  assert.equal(sent.length, 4);
  later(1_000); waves.wave("a", { targetSessionId: "a" }); waves.wave("a", null); waves.wave("nobody", { targetSessionId: "b" });
  assert.equal(sent.length, 4);
});
