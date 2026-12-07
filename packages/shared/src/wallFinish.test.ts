import assert from "node:assert/strict";
import test from "node:test";
import { defaultWallFinish, isRoomWallFinish, ROOM_WALL_FINISHES } from "./wallFinish.ts";
import { readRoomLayout } from "./roomLayout.ts";

test("default finish follows the room type", () => {
  assert.equal(defaultWallFinish({ id: "team-1-office-2", kind: "private" }), "panel");
  assert.equal(defaultWallFinish({ id: "shared-lobby", kind: "meeting" }), "hull");
  assert.equal(defaultWallFinish({ id: "shared-lounge", kind: "meeting" }), "panel");
  assert.equal(defaultWallFinish({ id: "x", kind: "restroom" }), "tile");
  assert.equal(defaultWallFinish({ id: "meeting-small-1", kind: "meeting" }), "panel");
  assert.equal(defaultWallFinish(undefined), "hull");
});

test("layout reader keeps known finishes and drops unknown ones", () => {
  assert.ok(ROOM_WALL_FINISHES.every(isRoomWallFinish));
  const base = { id: "w", axis: "horizontal", x: 0, z: 0, length: 4, thickness: 0.2, height: 2.4 };
  const layout = readRoomLayout({ layout: { version: 1, props: [], zones: [], doors: [], walls: [{ ...base, finish: "brick" }, { ...base, id: "w2", finish: "lava" }] } });
  assert.equal(layout.walls[0]!.finish, "brick");
  assert.equal(layout.walls[1]!.finish, undefined);
});

test("wallFinishFor prefers the stored finish, then the owning room", async () => {
  const { wallFinishFor } = await import("./wallFinish.ts");
  const zones = [{ id: "shared-lobby", kind: "meeting" as const }];
  assert.equal(wallFinishFor({ id: "shared-lobby-wall-n" }, zones), "hull");
  assert.equal(wallFinishFor({ id: "shared-lobby-wall-n", finish: "tile" }, zones), "tile");
  assert.equal(wallFinishFor({ id: "fence-1" }, zones), "hull");
});
