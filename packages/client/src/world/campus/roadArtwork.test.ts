import assert from "node:assert/strict";
import test from "node:test";
import { SHIP_PALETTE } from "../shipPalette.js";
import { paintRoadSurface } from "./roadArtwork.js";

function canvas() {
  const calls: { color: string; rectangle: number[] }[] = [];
  const context = { fillStyle: "", fillRect: (...rectangle: number[]) => { calls.push({ color: context.fillStyle, rectangle }); } };
  return { calls, context };
}
test("road art draws union first, then both edges and centre dashes in the original order", () => {
  const { calls, context } = canvas();
  paintRoadSurface(context, [{ id: "road", x: 0, z: 0, width: 10, depth: 2, kind: "major" }], 20, 10, 160, 80);
  assert.equal(calls[0]?.color, SHIP_PALETTE.corridor);
  assert.deepEqual(calls.slice(1, 3).map(call => call.color), [SHIP_PALETTE.corridorEdge, SHIP_PALETTE.corridorEdge]);
  assert.deepEqual(calls.slice(3).map(call => call.color), [SHIP_PALETTE.guideLight, SHIP_PALETTE.guideLight]);
  assert.deepEqual(calls[3]?.rectangle, [52, 39.3, 22.4, 1.4]);
  assert.deepEqual(calls[4]?.rectangle, [93.6, 39.3, 22.4, 1.4]);
});
test("vertical small-road artwork keeps dim dashes and at least 1.4 pixel paint width", () => {
  const { calls, context } = canvas();
  paintRoadSurface(context, [{ id: "road", x: 0, z: 0, width: 2, depth: 10, kind: "small" }], 20, 20, 20, 20);
  assert.ok(calls.slice(3).every(call => call.color === SHIP_PALETTE.guideLightDim && call.rectangle[2] === 1.4));
  assert.equal(calls.length, 5);
});
