import assert from "node:assert/strict";
import test from "node:test";
import { ART_VOXELS_PER_M } from "@gammyverse/shared";
import { MAP2D_DEFAULT_SCALE_PX_PER_M, MAP2D_MAX_SCALE_PX_PER_M } from "./constants";
import { restingScale, smoothsArt } from "./map2dPixels";
import { Map2dZoomRest } from "./map2dZoomRest";

const RATIOS = [0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 3];
const screenPixels = (pxPerM: number, dpr: number) => (pxPerM * dpr) / ART_VOXELS_PER_M;
const whole = (value: number) => Math.abs(value - Math.round(value)) < 1e-6;

test("art keeps hard pixels where they are all the same size or large, on every screen", () => {
  assert.equal(smoothsArt({ pxPerM: 32, dpr: 1 }), false);
  assert.equal(smoothsArt({ pxPerM: 16, dpr: 2 }), false, "one screen pixel per art pixel");
  assert.equal(smoothsArt({ pxPerM: 32, dpr: 2 }), false);
  assert.equal(smoothsArt({ pxPerM: 24, dpr: 2 }), true, "one and a half would alternate between one and two");
  assert.equal(smoothsArt({ pxPerM: 40, dpr: 2 }), false);
  assert.equal(smoothsArt({ pxPerM: 20, dpr: 1 }), true, "art that is made smaller is averaged");
  assert.equal(smoothsArt({ pxPerM: 6, dpr: 1 }), true);
});

test("on every screen the zoom rests where each art pixel is a whole number of screen pixels", () => {
  for (const dpr of RATIOS) for (let pxPerM = 6; pxPerM <= MAP2D_MAX_SCALE_PX_PER_M; pxPerM += 1.7) for (const cameFrom of [undefined, 6, MAP2D_MAX_SCALE_PX_PER_M]) {
    const rest = restingScale({ pxPerM, dpr }, cameFrom);
    assert.ok(rest <= MAP2D_MAX_SCALE_PX_PER_M + 1e-9);
    if (screenPixels(pxPerM, dpr) < 0.99) assert.equal(rest, pxPerM, "zoomed out it stays where it is");
    else assert.ok(whole(screenPixels(rest, dpr)) && Math.abs(screenPixels(rest, dpr) - screenPixels(pxPerM, dpr)) <= 1.02, `${pxPerM} at ratio ${dpr}: ${rest}`);
    assert.equal(restingScale({ pxPerM: rest, dpr }, rest), rest, "and is at rest there");
  }
  for (const dpr of RATIOS) assert.ok(restingScale({ pxPerM: MAP2D_DEFAULT_SCALE_PX_PER_M, dpr }) >= 80 - 1e-9, `people stay large at first with ratio ${dpr}`);
});

test("one step of the wheel or a button reaches the next resting place, a trembling finger does not", () => {
  assert.equal(restingScale({ pxPerM: 87, dpr: 1 }, 96), 64);
  assert.equal(restingScale({ pxPerM: 106, dpr: 1 }, 96), 128);
  assert.equal(restingScale({ pxPerM: 96 / 1.25, dpr: 1 }, 96), 64);
  assert.equal(restingScale({ pxPerM: 64 * 1.25, dpr: 1 }, 64), 96);
  for (const pxPerM of [94, 98]) assert.equal(restingScale({ pxPerM, dpr: 1 }, 96), 96);
});

test("the zoom waits for the hand to rest, then glides once; with reduced motion it steps", () => {
  const rest = new Map2dZoomRest();
  assert.deepEqual(rest.show({ pxPerM: 96, dpr: 1.25 }, 0, false), { pxPerM: 102.4, settled: true }, "the first picture is sharp at once");
  assert.deepEqual(rest.show({ pxPerM: 102.4, dpr: 1.25 }, 16, false), { pxPerM: 102.4, settled: false });
  for (const [nowMs, pxPerM] of [[100, 110], [200, 115], [300, 116], [400, 116]] as const) assert.deepEqual(rest.show({ pxPerM, dpr: 1.25 }, nowMs, false), { pxPerM, settled: false }, "while zooming nothing interferes");
  let last = 116, settled = 0;
  for (let nowMs = 490, asked = 116; nowMs < 900; nowMs += 16) {
    const shown = rest.show({ pxPerM: asked, dpr: 1.25 }, nowMs, false);
    assert.ok(shown.pxPerM >= last && shown.pxPerM - last < 4, `${last} to ${shown.pxPerM}`);
    last = shown.pxPerM;
    if (shown.settled) { settled += 1; asked = shown.pxPerM; }
  }
  assert.deepEqual([last, settled], [128, 1]);
  assert.equal(rest.show({ pxPerM: 116, dpr: 1.25 }, 1000, true).pxPerM, 116);
  assert.deepEqual(rest.show({ pxPerM: 116, dpr: 1.25 }, 1200, true), { pxPerM: 102.4, settled: true });
});
