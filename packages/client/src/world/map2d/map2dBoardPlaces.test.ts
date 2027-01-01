import assert from "node:assert/strict";
import { test } from "node:test";
import type { WallPiece } from "@gammyverse/shared";
import { boardPlace, placeBoards } from "./map2dBoardPlaces";

const wall = (x: number, z: number, length: number, wallId = "north") => ({ x, z, length, wallId }) as WallPiece;

test("a board makes way for a tree that rises above the wall, and keeps the middle otherwise", () => {
  const straight = [wall(-5, 0, 10), wall(5, 0, 10)], x = (tall: { from: number; to: number }[]) => boardPlace({ walls: straight, tall, middle: 0 }, 4).x;
  assert.equal(x([]), 0);
  assert.equal(x([{ from: -1, to: 2 }]), -3);
  assert.equal(x([{ from: -9, to: 9 }]), 0, "there is no other place");
});

test("a board may hang over a doorway, but not over the gap where an alcove begins", () => {
  assert.equal(boardPlace({ walls: [wall(-4, 0, 6), wall(4, 0, 6)], tall: [], middle: 0 }, 4).x, 0, "a doorway of 2 m in one wall");
  // The glass garden house: two outer walls in one line and the wall of the alcove between them.
  const outer = [wall(-5.6, 0, 6.1, "west"), wall(5.6, 0, 6.1, "east")], alcove = wall(0, -1.5, 5.4, "alcove");
  for (const widthM of [3, 5, 6, 12]) { const place = boardPlace({ walls: [...outer, alcove], tall: [], middle: 0 }, widthM); assert.deepEqual([place.x, place.wall.z], [0, -1.5], `${widthM} m`); }
  const { least, most } = boardPlace({ walls: [...outer, alcove], tall: [], middle: 0 }, 7.4);
  assert.deepEqual([least.toFixed(1), most.toFixed(1)], ["-1.0", "1.0"], "a wide one always covers the whole alcove");
  assert.equal(boardPlace({ walls: [wall(-4, 0, 12, "west"), wall(6, -1.5, 8, "alcove")], tall: [], middle: 1 }, 4).x, 0, "beside the step, not across it");
});

const board = (leftPx: number, widthPx: number, slackPx = 0, topPx = 0) => ({ leftPx, topPx, widthPx, heightPx: 20, leastPx: leftPx - slackPx, mostPx: leftPx + slackPx });

test("a free preferred spot skips the candidate search even in a crowded office", () => {
  let reads = 0;
  const choices = Array.from({ length: 150 }, (_, i) => ({
    choices: [{ ...board(200, 80, 200, i * 30), get leastPx() { reads++; return 0; } }],
    needed: true,
  }));
  assert.equal(placeBoards(choices, 960).length, choices.length);
  assert.ok(reads <= choices.length * 4, "candidate range reads should scale linearly for free spots");
});
test("boards that would touch move apart, then get smaller, and only what must be there is drawn over another", () => {
  const lefts = (...boards: Parameters<typeof placeBoards>[0]) => placeBoards(boards, 1000).map(({ leftPx, widthPx }) => [leftPx, widthPx]);
  const first = { choices: [board(100, 100)], needed: true };
  assert.deepEqual(lefts(first, { choices: [board(190, 100, 20)], needed: true }), [[100, 100], [204, 100]]);
  assert.deepEqual(lefts(first, { choices: [board(190, 100, 5), board(205, 70)], needed: true }), [[100, 100], [205, 70]]);
  assert.deepEqual(lefts(first, { choices: [board(190, 100)], needed: false }), [[100, 100]]);
  assert.deepEqual(lefts(first, { choices: [board(190, 100)], needed: true }), [[100, 100], [190, 100]]);
  assert.deepEqual(lefts(first, { choices: [], needed: true }), [[100, 100]]);
  assert.deepEqual(lefts({ choices: [board(-30, 100, 40)], needed: true }, { choices: [board(960, 100, 20)], needed: true }), [[0, 100], [940, 100]], "the edge of the screen");
});
