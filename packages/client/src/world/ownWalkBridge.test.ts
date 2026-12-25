import assert from "node:assert/strict";
import test from "node:test";
import { readRoomLayout, type RoomLayout } from "@gammyverse/shared";
import { BRIDGE_LIMIT_MS, OwnWalkBridge } from "./ownWalkBridge.ts";

const FRAME_MS = 16, SPEED_MPS = 6;
const map = (part: Partial<RoomLayout> = {}) => readRoomLayout({ version: 1, layout: { version: 1, props: [], zones: [], walls: [], doors: [], dimensions: { width: 60, depth: 60 }, ...part } });
/** Walks to the right with news every 48 ms until `heldUpAtMs`, then no news at all. Returns the shown place after `untilMs`. */
function walk({ othersMove = false, heldUpAtMs = 480, untilMs = 800, keysAt = (_ms: number): string[] => ["KeyD"], layout = map(), person = {} as object } = {}) {
  const bridge = new OwnWalkBridge(), shown: number[] = [];
  let known = 0, people = new Map<string, { x: number; z: number }>();
  for (let ms = 0; ms <= untilMs; ms += FRAME_MS) {
    if (ms <= heldUpAtMs && ms % (3 * FRAME_MS) === 0) { known = ms * SPEED_MPS / 1000; people = new Map([["me", { x: known, z: 0, ...person }], ["you", { x: 9, z: 9 }]]); }
    else if (othersMove && ms % (3 * FRAME_MS) === 0) people = new Map(people);
    const keys = new Set(keysAt(ms));
    shown.push(bridge.frame(people, "me", keys, keys.size > 0, layout, ms).get("me")!.x);
  }
  return { shown, end: shown.at(-1)!, known };
}

test("the own figure walks on at its pace while the news is held up, and never goes back", () => {
  const { shown, end, known } = walk();
  assert.ok(Math.abs(end - 0.8 * SPEED_MPS) < 0.2, `${end}`);
  assert.ok(end > known + 1);
  assert.ok(shown.every((x, index) => index === 0 || x >= shown[index - 1]!));
});

test("when the office tells about others and not about oneself, one stands", () => {
  const { shown, end, known } = walk({ othersMove: true });
  assert.equal(end, known);
  assert.ok(Math.max(...shown) <= known + SPEED_MPS * 0.1);
});

test("not longer than half a second: then the word of the office counts", () => {
  const { shown, end, known } = walk({ untilMs: 1_500 });
  assert.equal(end, known);
  assert.ok(Math.max(...shown) <= known + SPEED_MPS * BRIDGE_LIMIT_MS / 1000 + 0.1);
});

test("without the key, or with another key, it goes no step further", () => {
  for (const other of [[], ["KeyA"]]) {
    const { shown } = walk({ keysAt: ms => ms < 640 ? ["KeyD"] : other });
    const atRelease = shown[Math.floor(640 / FRAME_MS)]!;
    assert.equal(shown.at(-1), atRelease);
  }
});

test("a wall and the border of a room stop it as the office would", () => {
  const wall = map({ walls: [{ id: "w", axis: "vertical", x: 3.6, z: 0, length: 20, thickness: 0.2, height: 2.4 }] as never });
  assert.ok(walk({ layout: wall }).end < 3.6);
  const room = map({ zones: [{ id: "r", kind: "meeting", name: "Room", x: 6.6, z: 0, width: 6, depth: 6, color: "#ffffff" }] });
  assert.ok(walk({ layout: room }).end < 3.7, "the room may be locked");
});

test("a good line, a seat and a vehicle change nothing", () => {
  const people = new Map([["me", { x: 1, z: 1 }]]), bridge = new OwnWalkBridge();
  assert.equal(bridge.frame(people, "me", new Set(["KeyD"]), true, map(), 0), people);
  assert.equal(bridge.frame(people, null, new Set(), false, map(), 1), people);
  for (const person of [{ sittingPropId: "chair" }, { vehicleId: "car" }]) { const { end, known } = walk({ person }); assert.equal(end, known); }
});
