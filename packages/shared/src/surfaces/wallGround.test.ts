import assert from "node:assert/strict";
import test from "node:test";
import type { RoomLayout, RoomLayoutFloor, RoomLayoutWall } from "../roomLayout.js";
import { groundHeight } from "./groundPlan.js";
import { runsOnGround } from "./wallGround.js";
import { wallPieces } from "./wallPieces.js";

const DECK_M = 5 / 32;
const map = (walls: Partial<RoomLayoutWall>[], floors: Partial<RoomLayoutFloor>[]): RoomLayout => ({
  version: 1, dimensions: { width: 40, depth: 40 }, ground: { look: "grass" }, props: [], zones: [], doors: [],
  walls: walls.map((wall, i) => ({ id: `wall-${i}`, axis: "horizontal", x: 0, z: 0, length: 10, thickness: 0.2, height: 1, ...wall })),
  floors: floors.map((floor, i) => ({ id: `floor-${i}`, x: 0, z: 0, width: 3, depth: 3, look: "deck", ...floor })),
});
const ends = (layout: RoomLayout) => wallPieces(layout).map(({ axis, x, z, length, groundM }) => { const middle = axis === "horizontal" ? x : z; return [middle - length / 2, middle + length / 2, groundM]; });

test("a fence across a deck or a hill stands on the ground everywhere", () => {
  assert.deepEqual(ends(map([{}], [{}])), [[-5, -1.5, 0], [-1.5, 1.5, DECK_M], [1.5, 5, 0]]);
  for (const axis of ["horizontal", "vertical"] as const) for (const floor of [{ look: "slabs" as const, rise: 1 }, { look: "slabs" as const, rise: 0.8, steps: axis === "horizontal" ? "east" as const : "south" as const }, { look: "slabs" as const, rise: 1, shape: "round" as const }]) {
    const layout = map([{ axis }], [floor]), heightAt = groundHeight(layout), pieces = ends(layout);
    assert.ok(pieces.length >= 3);
    for (let offset = -4.99; offset < 5; offset += 0.03) {
      const piece = pieces.find(([start, end]) => offset >= start! && offset < end!)!, ground = axis === "horizontal" ? heightAt(offset, 0) : heightAt(0, offset);
      if (pieces.every(([start]) => Math.abs(offset - start!) > 0.04)) assert.equal(piece[2], ground, `${axis} at ${offset}`);
    }
  }
});

test("a wall on the edge of a hill stays in one piece on the hill, also where its end reaches over the corner", () => {
  const hill = { look: "slabs" as const, width: 10, depth: 6, rise: 1 };
  assert.deepEqual(ends(map([{ z: 3 }, { z: -3 }, { axis: "vertical", x: 5, length: 6.2 }], [hill])).map(([, , groundM]) => groundM), [1, 1, 1]);
});

test("a wall sinks into a carpet instead of getting a step on top", () => {
  assert.deepEqual(ends(map([{}], [{ look: "plush" }])), [[-5, 5, 0]]);
  assert.deepEqual(runsOnGround((offset) => Math.floor(offset * 32) / 32, 0, 0.25).map(({ groundM }) => groundM * 32), [0, 3, 6], "but many small steps are not flat");
});

test("the pattern of a wall goes on from piece to piece, on both sides", () => {
  assert.deepEqual(wallPieces(map([{}], [{}])).map(({ patternFrom }) => patternFrom), [{ front: 0, back: 6.5 }, { front: 3.5, back: 3.5 }, { front: 6.5, back: 0 }]);
  // The front of a wall from north to south looks east: its left end is in the south.
  assert.deepEqual(wallPieces(map([{ axis: "vertical" }], [{}]))[0]!.patternFrom, { front: 6.5, back: 0 });
  assert.equal(wallPieces(map([{}], []))[0]!.patternFrom, undefined);
});
