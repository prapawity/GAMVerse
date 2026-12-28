import assert from "node:assert/strict";
import test from "node:test";
import { PlayerState } from "@gammyverse/shared";
import { registerRollingChairMessages } from "./rollingChair.js";

function fixture() {
  const player = new PlayerState(); player.presence = "online";
  let handler!: (client: { sessionId: string }, payload: unknown) => void;
  registerRollingChairMessages({ onMessage: (_event, act) => { handler = act; } }, { player: id => id === "member" ? player : undefined });
  return { player, send: (payload: unknown, id = "member") => handler({ sessionId: id }, payload) };
}

test("retired chair messages never mount a player or disturb an automatic horse ride", () => {
  const f = fixture(); f.player.ridingHorse = true;
  for (const payload of [{ seated: true }, { toggle: true }, { seated: false }]) {
    f.send(payload);
    assert.equal(f.player.rollingChair, false);
    assert.equal(f.player.ridingHorse, true);
  }
});

test("invalid chair messages and unknown or absent players cannot change state", () => {
  const f = fixture(); f.player.rollingChair = true;
  for (const payload of [null, true, {}, { seated: "true" }, { toggle: false }, { seated: true, toggle: true }]) f.send(payload);
  f.send({ seated: true }, "stranger");
  assert.equal(f.player.rollingChair, true);
  f.player.presence = "reconnecting";
  f.send({ seated: false });
  assert.equal(f.player.rollingChair, true);
  f.player.presence = "online";
  f.send({ seated: true });
  assert.equal(f.player.rollingChair, false);
});
