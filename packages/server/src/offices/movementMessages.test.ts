import assert from "node:assert/strict";
import test from "node:test";
import { GESTURES } from "@gammyverse/shared";
import { withWalkRoom } from "./walkRoomKit.js";
test("accepted movement acks only the sender, keeps legacy compatibility, and ends a delayed burst with the stop", () =>
  withWalkRoom(
    {
      layout: { dimensions: { width: 60, depth: 60 } },
      people: { ann: { x: -10, z: 0 }, bob: { x: 10, z: 0 } },
    },
    async (kit) => {
      const ann = kit.player("ann"),
        bob = kit.player("bob");
      assert.equal(ann.lastMoveSeq, 0);
      assert.equal(bob.lastMoveSeq, 0);
      await kit.say("ann", "input", { x: 1, z: 0, moveSeq: 1 });
      assert.equal(ann.lastMoveSeq, 1);
      assert.equal(bob.lastMoveSeq, 0);
      assert.equal(ann.x, -10, "acknowledgment does not accept client positions or simulate movement");
      await kit.say("ann", "input", { x: 1, z: 0, moveSeq: 2 });
      await kit.say("ann", "input", { x: 0, z: 0, facingYaw: 1.5, moveSeq: 3 });
      assert.equal(ann.lastMoveSeq, 3);
      assert.deepEqual([kit.internals.movementInputs.get("ann")!.x, kit.internals.movementInputs.get("ann")!.z], [0, 0]);
      await kit.tick();
      assert.equal(ann.x, -10);
      await kit.say("ann", "input", { x: 0, z: 0, facingYaw: 2 });
      assert.equal(ann.lastMoveSeq, 3, "look-only and idle legacy inputs leave the ack intact");
      await kit.say("bob", "input", { x: 1, z: 0, moveSeq: 0xffffffff });
      assert.equal(bob.lastMoveSeq, 0xffffffff);
      assert.equal(ann.lastMoveSeq, 3);
      await kit.say("ann", "input", { x: 1, z: 0 });
      await kit.tick();
      assert.ok(ann.x > -10, "legacy movement still moves under room simulation");
      assert.equal(ann.lastMoveSeq, 3);
    },
  ));
test("invalid sequence or direction and an absent or offline player cannot change acknowledgments", () =>
  withWalkRoom(
    {
      layout: { dimensions: { width: 60, depth: 60 } },
      people: { ann: { x: -10, z: 0 } },
    },
    async (kit) => {
      await kit.say("ann", "input", { x: 0, z: 0, moveSeq: 7 });
      for (const moveSeq of [0, -1, 1.5, 0x100000000, Infinity, NaN, "8", null]) {
        await kit.say("ann", "input", { x: 1, z: 0, moveSeq });
        assert.equal(kit.player("ann").lastMoveSeq, 7);
        assert.equal(kit.internals.movementInputs.get("ann")!.x, 0);
      }
      await kit.say("ann", "input", { x: 2, z: 0, moveSeq: 8 });
      assert.equal(kit.player("ann").lastMoveSeq, 7);
      kit.player("ann").presence = "away";
      await kit.say("ann", "input", { x: 1, z: 0, moveSeq: 8 });
      assert.equal(kit.player("ann").lastMoveSeq, 7);
      kit.player("ann").presence = "online";
      await kit.say("ann", "input", { x: 1, z: 0, moveSeq: 8 });
      assert.equal(kit.player("ann").lastMoveSeq, 8, "a returned player accepts input once online");
      const ann = kit.player("ann");
      kit.room.state.players.delete("ann");
      await kit.say("ann", "input", { x: 1, z: 0, moveSeq: 8 });
      assert.equal(ann.lastMoveSeq, 8);
    },
  ));

test("accepted sequenced movement clears a loop while keeping the chair and rejected input preserves both", () =>
  withWalkRoom({ layout: { dimensions: { width: 60, depth: 60 } }, people: { ann: { x: -10, z: 0 } } }, async (kit) => {
    const player = kit.player("ann");
    const loop = GESTURES.find((gesture) => gesture.lasts === "loop")!;
    await kit.say("ann", "rollingChair", { seated: true });
    await kit.say("ann", "gesture", { id: loop.id });
    await kit.say("ann", "input", { x: 1, z: 0, moveSeq: 0 });
    assert.equal(player.lastMoveSeq, 0);
    assert.equal(player.gestureId, loop.id);
    assert.equal(player.rollingChair, true);
    await kit.say("ann", "input", { x: 0, z: 0, moveSeq: 12 });
    assert.equal(player.lastMoveSeq, 12);
    assert.equal(player.gestureId, loop.id, "a stationary stop does not end the chosen loop");
    await kit.say("ann", "input", { x: 1, z: 0, moveSeq: 13 });
    assert.equal(player.lastMoveSeq, 13);
    assert.equal(player.gestureId, "");
    assert.equal(player.rollingChair, true);
    await kit.say("ann", "input", { x: 0, z: 0, moveSeq: 14 });
    await kit.say("ann", "input", { x: 0, z: 0, facingYaw: 1 });
    assert.equal(player.lastMoveSeq, 14);
    await kit.tick();
    assert.equal(player.x, -10, "the final stop governs room simulation");
  }));
