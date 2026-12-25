import assert from "node:assert/strict";
import test from "node:test";
import { calmed, lineAt, lineBetween, lineFrom, lineThrough } from "./softLine.js";

test("a line lies level where it has to and bends softly in between", () => {
  const line = lineThrough([{ west: 10, east: 20, z: 4 }, { west: -10, east: 0, z: 0 }]);
  assert.deepEqual([-50, -10, -5, 0, 5, 10, 15, 99].map((x) => lineAt(line, x)), [0, 0, 0, 0, 2, 4, 4, 4]);
  assert.ok(lineAt(line, 1) < 0.2 && lineAt(line, 9) > 3.8, "no corner where the bend begins and ends");
});

test("the range of a line between two places holds every bend", () => {
  const line = [{ x: 0, z: 0 }, { x: 4, z: -3 }, { x: 8, z: 5 }];
  const { north, south } = lineBetween(line, 0, 8);
  assert.ok(Math.abs(north + 3) < 0.01 && Math.abs(south - 5) < 0.01);
  assert.deepEqual(lineFrom(line, 2, 6).map(({ x }) => x), [2, 4, 6]);
});

test("neighbours that differ too much are moved apart to one side only", () => {
  assert.deepEqual(calmed([0, 0, 5, 0], 2, -1), [0, 0, 2, 0]);
  assert.deepEqual(calmed([0, 0, 5, 0], 2, 1), [1, 3, 5, 3]);
});
