import assert from "node:assert/strict";
import test from "node:test";
import { GESTURES, HAND_THINGS, PlayerState } from "@gammyverse/shared";
import { PersonSignals } from "./personSignals.js";
test("signal handlers validate IDs, use current server time and restart the same gesture", () => {
  let now = 1_800_000_000_000;
  const p = new PlayerState();
  p.presence = "online";
  p.dancing = true;
  const handlers = new Map<string, (client: { sessionId: string }, payload: unknown) => void>();
  const signals = new PersonSignals(
    (id) => (id === "alice" ? p : undefined),
    () => now,
    () => now,
  );
  signals.register({
    onMessage: (name, fn) => {
      handlers.set(name, fn);
    },
  });
  const send = (event: string, payload: unknown, id = "alice") => handlers.get(event)!({ sessionId: id }, payload);
  send("gesture", { id: "unknown" });
  send("thing", { id: "unknown" });
  assert.deepEqual([p.gestureId, p.handThingId, p.gestureStartedAtMs], ["", "", 0]);
  send("gesture", { id: GESTURES[0]!.id });
  assert.equal(p.gestureId, GESTURES[0]!.id);
  assert.equal(p.gestureStartedAtMs, now);
  assert.equal(p.dancing, false);
  const began = p.gestureStartedAtMs;
  now += 1000;
  send("gesture", { id: GESTURES[0]!.id });
  assert.ok(p.gestureStartedAtMs > began);
  send("gesture", { id: "" });
  assert.equal(p.gestureId, "", "stops are accepted without waiting");
  now += 1000;
  send("gesture", { id: "" });
  assert.equal(p.gestureId, "");
  assert.equal(p.gestureStartedAtMs, 0);
  now += 1000;
  send("thing", { id: HAND_THINGS[0]!.id }, "outsider");
  assert.equal(p.handThingId, "");
  send("thing", { id: HAND_THINGS[0]!.id });
  assert.equal(p.handThingId, HAND_THINGS[0]!.id);
  now += 1000;
  send("thing", { id: "" });
  assert.equal(p.handThingId, "");
  signals.dispose();
  now += 1000;
  send("gesture", { id: GESTURES[0]!.id });
  assert.equal(p.gestureId, "");
});

import { withWalkRoom } from "./walkRoomKit.js";
test("real room handlers isolate rate limits and refuse offline users and malformed payloads", () =>
  withWalkRoom(
    {
      layout: { dimensions: { width: 60, depth: 60 } },
      people: { ann: { x: -10, z: 0 }, bob: { x: 10, z: 0 } },
    },
    async (kit) => {
      const gesture = GESTURES[0]!.id,
        thing = HAND_THINGS[0]!.id;
      for (const payload of [null, {}, [], { id: 1 }, { id: "constructor" }, { id: "not-a-gesture" }]) await kit.say("ann", "gesture", payload);
      for (const payload of [null, {}, [], { id: 1 }, { id: "not-a-thing" }]) await kit.say("ann", "thing", payload);
      for (const payload of [null, {}, { toggle: false }, { toggle: "true" }]) await kit.say("ann", "dance", payload);
      assert.equal(kit.player("ann").handThingId, "");
      assert.equal(Boolean(kit.player("ann").dancing), false);
      await kit.say("ann", "gesture", { id: gesture });
      await kit.say("ann", "thing", { id: thing });
      await kit.say("bob", "gesture", { id: gesture });
      assert.equal(kit.player("ann").gestureId, gesture);
      assert.equal(kit.player("ann").handThingId, thing);
      assert.equal(kit.player("bob").gestureId, gesture);
      await kit.tick(0.05);
      await kit.say("ann", "gesture", { id: "" });
      assert.equal(kit.player("ann").gestureStartedAtMs, 0);
      kit.player("bob").presence = "away";
      await kit.tick(0.2);
      await kit.say("bob", "gesture", { id: "" });
      assert.equal(kit.player("bob").gestureId, gesture);
    },
  ));

test("manual and automatic movement end loop gestures and dance replaces chosen gestures", () =>
  withWalkRoom(
    {
      layout: { dimensions: { width: 60, depth: 60 } },
      people: { ann: { x: -10, z: 0 } },
    },
    async (kit) => {
      const loop = GESTURES.find((g) => g.lasts === "loop")!;
      const shot = GESTURES.find((g) => g.lasts !== "loop")!;
      await kit.say("ann", "gesture", { id: loop.id });
      await kit.say("ann", "dance", { toggle: true });
      assert.equal(kit.player("ann").dancing, true);
      assert.equal(kit.player("ann").gestureId, "");
      await kit.tick(0.2);
      await kit.say("ann", "gesture", { id: loop.id });
      assert.equal(kit.player("ann").gestureId, loop.id);
      await kit.say("ann", "input", { x: 1, z: 0 });
      assert.equal(kit.player("ann").dancing, false);
      assert.equal(kit.player("ann").gestureId, "");
      await kit.say("ann", "input", { x: 0, z: 0 });
      await kit.tick(0.2);
      await kit.say("ann", "gesture", { id: loop.id });
      await kit.say("ann", "auto-move", { x: 0, z: 0 });
      assert.equal(kit.player("ann").gestureId, "");
      await kit.say("ann", "auto-move-cancel", {});
      await kit.tick(0.2);
      await kit.say("ann", "gesture", { id: shot.id });
      await kit.say("ann", "dance", { toggle: true });

      assert.equal(kit.player("ann").dancing, true);
      assert.equal(kit.player("ann").gestureId, "");
      assert.equal(kit.player("ann").gestureStartedAtMs, 0);
    },
  ));

test("forget drops only that player's limits, dispose stops every retained handler", () => {
  const people = new Map(
    ["alice", "bob"].map((id) => {
      const player = new PlayerState();
      player.presence = "online";
      return [id, player] as const;
    }),
  );
  const handlers = new Map<string, (client: { sessionId: string }, payload: unknown) => void>();
  const signals = new PersonSignals(
    (id) => people.get(id),
    () => 1000,
    () => 1000,
  );
  signals.register({
    onMessage: (name, fn) => {
      handlers.set(name, fn);
    },
  });
  const gesture = GESTURES[0]!.id;
  for (const id of people.keys()) handlers.get("gesture")!({ sessionId: id }, { id: gesture });
  signals.forget("alice");
  handlers.get("gesture")!({ sessionId: "alice" }, { id: GESTURES[1]!.id });
  handlers.get("gesture")!({ sessionId: "bob" }, { id: GESTURES[1]!.id });
  assert.equal(people.get("alice")!.gestureId, GESTURES[1]!.id);
  assert.equal(people.get("bob")!.gestureId, gesture);
  signals.dispose();
  handlers.get("thing")!({ sessionId: "alice" }, { id: HAND_THINGS[0]!.id });
  assert.equal(people.get("alice")!.handThingId, "");
});

test("limiting uses its own clock independently of an injected gesture timestamp", () => {
  let wall = 100_000,
    mono = 1000;
  const player = new PlayerState();
  player.presence = "online";
  const handlers = new Map<string, (client: { sessionId: string }, payload: unknown) => void>();
  const signals = new PersonSignals(
    () => player,
    () => wall,
    () => mono,
  );
  signals.register({
    onMessage: (name, fn) => {
      handlers.set(name, fn);
    },
  });
  const send = (id: string) => handlers.get("gesture")!({ sessionId: "ann" }, { id });
  send(GESTURES[0]!.id);
  assert.equal(player.gestureStartedAtMs, wall);
  wall -= 30_000;
  mono += 200;
  send(GESTURES[1]!.id);
  assert.equal(player.gestureId, GESTURES[1]!.id);
  assert.equal(player.gestureStartedAtMs, wall);
  send("");
  assert.equal(player.gestureId, "");
});

test("a loop started mid-route ends on actual motion, but following nearby keeps it", () =>
  withWalkRoom(
    {
      layout: { dimensions: { width: 60, depth: 60 } },
      people: { ann: { x: -10, z: 0 }, bob: { x: -8.7, z: 0 } },
    },
    async (kit) => {
      const loop = GESTURES.find((g) => g.lasts === "loop")!;
      await kit.say("ann", "gesture", { id: loop.id });
      await kit.say("ann", "follow-player", { targetSessionId: "bob" });
      assert.equal(kit.player("ann").gestureId, loop.id, "nearby follow needs no walk");
      await kit.say("ann", "follow-stop", {});
      await kit.tick(1);
      await kit.say("ann", "auto-move", { x: 10, z: 0 });
      await kit.tick(0.2);
      await kit.say("ann", "gesture", { id: loop.id });
      assert.equal(kit.player("ann").gestureId, loop.id);
      await kit.tick();
      assert.equal(kit.player("ann").gestureId, "");
    },
  ));

import { ROOM_PROP_CATALOG } from "@gammyverse/shared";
test("accepted vehicle entry ends a loop and session cleanup resets signal limits", () =>
  withWalkRoom(
    {
      layout: {
        dimensions: { width: 60, depth: 60 },
        props: [
          { id: "car", asset: ROOM_PROP_CATALOG.find((p) => p.vehicleId)!.asset, x: 0, z: 0, width: 2, depth: 2, rotation: 0, collision: false },
        ],
      },
      people: { ann: { x: 2, z: 0 } },
    },
    async (kit) => {
      const loop = GESTURES.find((g) => g.lasts === "loop")!;
      await kit.say("ann", "gesture", { id: loop.id });
      await kit.say("ann", "vehicle-interact", { propId: "car" });
      assert.equal(kit.player("ann").gestureId, "");
      // Exercise the real room cleanup seam, then reuse the id without advancing the clock.
      (kit.room as unknown as { clearSessionState(id: string): void }).clearSessionState("ann");
      await kit.say("ann", "gesture", { id: GESTURES[0]!.id });
      assert.equal(kit.player("ann").gestureId, GESTURES[0]!.id);
    },
  ));

test("rolling chair keeps gestures while idle, refuses dance and clears only loops on manual rolling", () =>
  withWalkRoom({ layout: { dimensions: { width: 60, depth: 60 } }, people: { ann: { x: -10, z: 0 } } }, async (kit) => {
    const player = kit.player("ann");
    const loop = GESTURES.find((gesture) => gesture.lasts === "loop")!;
    const shot = GESTURES.find((gesture) => gesture.lasts !== "loop")!;
    await kit.say("ann", "dance", { toggle: true });
    assert.equal(player.dancing, true);
    await kit.say("ann", "rollingChair", { seated: true });
    assert.equal(player.dancing, false, "taking a chair ends the standing dance");
    await kit.say("ann", "gesture", { id: loop.id });
    await kit.say("ann", "thing", { id: HAND_THINGS[0]!.id });
    await kit.tick(0.2);
    assert.equal(player.x, -10);
    assert.equal(player.gestureId, loop.id);
    await kit.say("ann", "dance", { toggle: true });
    assert.equal(player.dancing, false, "a rolling chair never starts a standing dance");
    assert.equal(player.gestureId, loop.id, "a rejected dance preserves the chosen gesture");
    await kit.say("ann", "input", { x: 1, z: 0 });
    assert.equal(player.rollingChair, true, "manual direction rolls the chair rather than standing up");
    assert.equal(player.gestureId, "");
    assert.equal(player.gestureStartedAtMs, 0);
    assert.equal(player.handThingId, HAND_THINGS[0]!.id);
    await kit.tick(0.2);
    await kit.say("ann", "gesture", { id: shot.id });
    await kit.say("ann", "input", { x: 1, z: 0 });
    assert.equal(player.gestureId, shot.id, "a one-shot gesture survives movement as before");
    await kit.say("ann", "input", { x: 0, z: 0 });
    await kit.tick(0.2);
    await kit.say("ann", "gesture", { id: loop.id });
    await kit.say("ann", "auto-move", { x: player.x + 4, z: 0 });
    assert.equal(player.rollingChair, false, "a short journey stands from a manual chair");
    assert.equal(player.gestureId, "", "accepted short travel ends the loop");
    assert.equal(player.gestureStartedAtMs, 0);
    assert.equal(player.handThingId, HAND_THINGS[0]!.id);
    await kit.say("ann", "auto-move-cancel");
    await kit.tick(0.2);
    await kit.say("ann", "gesture", { id: loop.id });
    assert.equal(player.gestureId, loop.id);
    await kit.say("ann", "auto-move", { x: player.x + 18, z: 0 });
    await kit.tick(0.5);
    assert.equal(player.rollingChair, true, "an accepted long journey takes its own chair");
    assert.equal(player.gestureId, "", "automatic rolling ends the loop too");
    assert.equal(player.gestureStartedAtMs, 0);
    assert.equal(player.handThingId, HAND_THINGS[0]!.id);
    await kit.say("ann", "auto-move-cancel");
    assert.equal(player.rollingChair, false, "cancelling ends the automatic chair");
    const stoppedX = player.x;
    await kit.tick(0.2);
    assert.equal(player.x, stoppedX, "the cancelled trip does not resume");
    await kit.say("ann", "input", { x: 1, z: 0 });
    await kit.tick();
    assert.ok(Math.abs(player.x - stoppedX - 6.3 * 0.05) < 1e-9, "manual movement resumes at walking speed");
    assert.equal(player.handThingId, HAND_THINGS[0]!.id);
  }));
