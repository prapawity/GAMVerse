import assert from "node:assert/strict";
import test from "node:test";
import { PlayerState, type Position } from "@gammyverse/shared";
import { openWalkRoom, withWalkRoom } from "./walkRoomKit.js";

const layout = { dimensions: { width: 60, depth: 60 } };
const people = { ann: { x: -20, z: 0 }, bob: { x: 0, z: 0 }, cid: { x: 20, z: 0 } };
test("follow messages reject malformed targets and unavailable players without beginning a search", () =>
  withWalkRoom({ layout, people }, async (kit) => {
    kit.player("ann").rollingChair = true;
    for (const payload of [null, {}, [], { targetSessionId: 7 }]) await kit.say("ann", "follow-player", payload);
    assert.equal(kit.requests.length, 0);
    await kit.say("ann", "follow-player", { targetSessionId: "missing" });
    assert.deepEqual(kit.sent("ann", "follow-status"), [{ status: "unavailable", targetSessionId: "missing" }]);
    assert.equal(kit.player("ann").rollingChair, true, "an unavailable follow does not stand up from the chair");
    await kit.tick(0.6);
    await kit.say("ann", "follow-player", { targetSessionId: "ann" });
    assert.deepEqual(kit.sent("ann", "follow-status").at(-1), { status: "unavailable", targetSessionId: "ann" });
  }));
test("a replaced pending follow cannot install its old route or alert its former target", async () => {
  const replies: Array<(value: { points: Position[] }) => void> = [];
  await withWalkRoom(
    {
      layout,
      people,
      answer: () =>
        new Promise((resolve) => {
          replies.push(resolve);
        }),
    },
    async (kit) => {
      await kit.say("ann", "follow-player", { targetSessionId: "bob" });
      await kit.tick(0.6);
      await kit.say("ann", "follow-player", { targetSessionId: "cid" });
      assert.equal(replies.length, 2);
      kit.player("bob").presence = "away";
      replies[0]!({ points: [{ x: -2, z: 0 }] });
      await kit.settle();
      assert.equal(kit.internals.autoRoutes.has("ann"), false);
      assert.deepEqual(kit.sent("bob", "follow-alert"), []);
      replies[1]!({ points: [{ x: 18, z: 0 }] });
      await kit.settle();
      assert.equal((kit.internals.autoRoutes.get("ann") as { followTargetSessionId?: string })?.followTargetSessionId, "cid");
      assert.equal(kit.sent("cid", "follow-alert").length, 1);
      assert.deepEqual(
        kit.sent("ann", "follow-status").map((item) => (item as { status: string }).status),
        ["started", "stopped", "started"],
      );
    },
  );
});
test("an unavailable worker route ends initial following and does not retry after target motion", () =>
  withWalkRoom(
    {
      layout,
      people,
      answer: async () => null,
    },
    async (kit) => {
      await kit.say("ann", "follow-player", { targetSessionId: "bob" });
      assert.deepEqual(
        kit.sent("ann", "follow-status").map((item) => (item as { status: string }).status),
        ["started", "unreachable"],
      );
      assert.deepEqual(kit.sent("bob", "follow-alert"), []);
      kit.player("bob").x += 2;
      await kit.tick(1);
      assert.equal(kit.requests.length, 1);
      assert.equal(kit.internals.autoRoutes.has("ann"), false);
    },
  ));
test("replacing a target's player object while searching ends follow without accepting a stale route", async () => {
  let reply!: (value: { points: Position[] }) => void;
  await withWalkRoom(
    {
      layout,
      people,
      answer: () =>
        new Promise((resolve) => {
          reply = resolve;
        }),
    },
    async (kit) => {
      await kit.say("ann", "follow-player", { targetSessionId: "bob" });
      const replacement = new PlayerState();
      replacement.presence = "online";
      replacement.x = 0;
      replacement.z = 0;
      kit.room.state.players.set("bob", replacement);
      reply({ points: [{ x: -2, z: 0 }] });
      await kit.settle();
      assert.deepEqual(kit.sent("ann", "follow-status").at(-1), { status: "target-left", targetSessionId: "bob" });
      assert.equal(kit.internals.autoRoutes.has("ann"), false);
      assert.deepEqual(kit.sent("bob", "follow-alert"), []);
    },
  );
});
test("only the followed person can cancel and established departure alerts each side once", () =>
  withWalkRoom(
    {
      layout,
      people: { ann: { x: 0, z: 0 }, bob: { x: 1.35, z: 0 }, cid: { x: 20, z: 0 } },
    },
    async (kit) => {
      await kit.say("ann", "follow-player", { targetSessionId: "bob" });
      assert.equal(kit.sent("bob", "follow-alert").length, 1);
      await kit.say("cid", "follow-cancel", { followerSessionId: "ann" });
      assert.equal(kit.sent("ann", "follow-status").length, 1);
      await kit.say("bob", "follow-cancel", { followerSessionId: "ann" });
      assert.deepEqual(kit.sent("ann", "follow-status").at(-1), { status: "cancelled", targetSessionId: "bob" });
      assert.deepEqual(kit.sent("bob", "follow-ended").at(-1), { followerSessionId: "ann", reason: "cancelled" });
      await kit.tick(0.6);
      await kit.say("ann", "follow-player", { targetSessionId: "bob" });
      kit.room.onLeave(kit.clients.bob as never, 1000);
      assert.deepEqual(kit.sent("ann", "follow-status").at(-1), { status: "target-left", targetSessionId: "bob" });
      assert.equal(kit.sent("bob", "follow-ended").length, 2);
    },
  ));

test("disposing a room fences pending follow work without sending new follow events", async () => {
  let reply!: (value: { points: Position[] }) => void;
  const kit = await openWalkRoom({
    layout,
    people,
    answer: () =>
      new Promise((resolve) => {
        reply = resolve;
      }),
  });
  try {
    await kit.say("ann", "follow-player", { targetSessionId: "bob" });
    const before = [...kit.sent("ann", "follow-status")];
    kit.close();
    reply({ points: [{ x: -2, z: 0 }] });
    await kit.settle();
    assert.deepEqual(kit.sent("ann", "follow-status"), before);
    assert.equal(kit.internals.autoRoutes.has("ann"), false);
    assert.deepEqual(kit.sent("bob", "follow-alert"), []);
    assert.deepEqual(kit.sent("bob", "follow-ended"), []);
  } catch (error) {
    kit.close();
    throw error;
  }
});
