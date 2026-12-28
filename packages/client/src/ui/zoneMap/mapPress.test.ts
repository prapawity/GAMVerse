import assert from "node:assert/strict";
import test from "node:test";
import { placeBelow, pressedPlace } from "./mapPress";

const near = (found: { x: number; z: number } | null, x: number, z: number) => assert.ok(found && Math.abs(found.x - x) < 1e-9 && Math.abs(found.z - z) < 1e-9, JSON.stringify(found));
/** Metres to screen: turned, `scale` pixels for each metre, with the middle of the office at (300, 200). */
const matrix = (scale: number, turnRad = 0) => ({ a: scale * Math.cos(turnRad), b: scale * Math.sin(turnRad), c: -scale * Math.sin(turnRad), d: scale * Math.cos(turnRad), e: 300, f: 200 });

test("a press finds the place that is drawn there, also on a map turned with the camera", () => {
  near(placeBelow(matrix(2), 340, 190), 20, -5);
  for (const turn of [0.4, Math.PI / 2, -2.5]) {
    const { a, b, c, d, e, f } = matrix(3, turn);
    near(placeBelow({ a, b, c, d, e, f }, a * 12 + c * -7 + e, b * 12 + d * -7 + f), 12, -7);
  }
});

test("a map without a size and a press of a key have no place", () => {
  assert.equal(placeBelow(matrix(0), 340, 190), null);
  const ground = { getScreenCTM: () => matrix(2) } as unknown as SVGGraphicsElement;
  near(pressedPlace(ground, { detail: 1, clientX: 340, clientY: 190 }), 20, -5);
  assert.equal(pressedPlace(ground, { detail: 0, clientX: 0, clientY: 0 }), null);
  assert.equal(pressedPlace(null, { detail: 1, clientX: 340, clientY: 190 }), null);
});
