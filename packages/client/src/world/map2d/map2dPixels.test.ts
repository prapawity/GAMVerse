import assert from "node:assert/strict";
import test from "node:test";
import { ART_VOXELS_PER_M } from "@gammyverse/shared";
import { MAP2D_DEFAULT_SCALE_PX_PER_M, MAP2D_MAX_SCALE_PX_PER_M } from "./constants";
import { largestScale, restingScale, smoothsArt } from "./map2dPixels";
import { map2dWheelScale } from "./map2dProjection";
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
    else assert.ok(whole(screenPixels(rest, dpr)) && Math.abs(screenPixels(rest, dpr) - screenPixels(pxPerM, dpr)) <= 1.03, `${pxPerM} at ratio ${dpr}: ${rest}`);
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

/** A zoom and its owner, who keeps what is shown. `turn` is one movement of the hand, followed by a pause. */
function hand(pxPerM: number, dpr: number) {
  const rest = new Map2dZoomRest(), view = { pxPerM, dpr }, seen: number[] = [];
  let nowMs = 0;
  const wait = (ms: number) => { for (const end = nowMs + ms; nowMs < end; nowMs += 16) seen.push((view.pxPerM = rest.show(view, nowMs, false).pxPerM)); return view.pxPerM; };
  wait(400);
  return { view, seen, wait, turn: (deltaY: number, pauseMs = 600) => { view.pxPerM = map2dWheelScale(view, deltaY); return wait(pauseMs); } };
}

test("from every resting place one notch of the wheel leads to the next one, and short scrolls add up until they do", () => {
  for (const dpr of [1, 1.25, 1.5, 2]) {
    const last = Math.round(screenPixels(largestScale(dpr), dpr)), size = (pxPerM: number) => Math.round(screenPixels(pxPerM, dpr) * 1e6) / 1e6;
    for (let from = 1; from <= last; from += 1) {
      const start = (from * ART_VOXELS_PER_M) / dpr, what = `from ${from} at ratio ${dpr}`;
      for (const deltaY of [100, 120, 40]) {
        assert.equal(size(hand(start, dpr).turn(-deltaY)), Math.min(last, from + 1), `in ${what} by ${deltaY}`);
        const out = size(hand(start, dpr).turn(deltaY));
        assert.ok(from === 1 ? out < 0.97 : out === from - 1, `out ${what} by ${deltaY}: ${out}`);
      }
      for (const deltaY of [-4, 4]) {
        const { turn, view } = hand(start, dpr);
        for (let i = 0; i < 7; i += 1) turn(deltaY);
        assert.ok(deltaY < 0 ? size(view.pxPerM) === Math.min(last, from + 1) : from === 1 || size(view.pxPerM) === from - 1, `seven times ${deltaY} ${what}: ${size(view.pxPerM)}`);
      }
    }
  }
});

test("a notch during the glide leads one step further, and one the other way leads back", () => {
  for (const [second, end] of [[-100, 128], [100, 64]] as const) {
    const { view, turn, wait } = hand(64, 1);
    const during = turn(-100, 240);
    assert.ok(during > 75 && during < 96, `it is gliding from 71 to 96: ${during}`);
    turn(second);
    assert.equal(wait(100), end);
    assert.equal(view.pxPerM, end);
  }
});

test("at the largest zoom of a screen nothing zooms further, so nothing glides back", () => {
  for (const dpr of RATIOS) {
    const largest = largestScale(dpr), { seen, turn } = hand(largest, dpr);
    assert.ok(largest <= MAP2D_MAX_SCALE_PX_PER_M && largest > MAP2D_MAX_SCALE_PX_PER_M - ART_VOXELS_PER_M / dpr && whole(screenPixels(largest, dpr)));
    for (let i = 0; i < 3; i += 1) turn(-100);
    assert.deepEqual([...new Set(seen)], [largest], `ratio ${dpr}`);
  }
});

test("the zoom waits for the hand to rest, then glides once; with reduced motion it steps", () => {
  const rest = new Map2dZoomRest();
  assert.deepEqual(rest.show({ pxPerM: 96, dpr: 1.25 }, 0, false), { pxPerM: 102.4, resting: true }, "the first picture is sharp at once");
  assert.deepEqual(rest.show({ pxPerM: 102.4, dpr: 1.25 }, 16, false), { pxPerM: 102.4, resting: true });
  for (const [nowMs, pxPerM] of [[100, 110], [200, 115], [300, 116], [400, 116]] as const) assert.deepEqual(rest.show({ pxPerM, dpr: 1.25 }, nowMs, false), { pxPerM, resting: false }, "while zooming nothing interferes");
  let last = 116;
  for (let nowMs = 490; nowMs < 900; nowMs += 16) {
    const { pxPerM } = rest.show({ pxPerM: last, dpr: 1.25 }, nowMs, false);
    assert.ok(pxPerM >= last && pxPerM - last < 4, `${last} to ${pxPerM}`);
    last = pxPerM;
  }
  assert.equal(last, 128);
  assert.equal(rest.show({ pxPerM: 116, dpr: 1.25 }, 1000, true).pxPerM, 116);
  assert.deepEqual(rest.show({ pxPerM: 116, dpr: 1.25 }, 1200, true), { pxPerM: 102.4, resting: true });
  assert.deepEqual(rest.show({ pxPerM: 102.4, dpr: 1 }, 1216, false), { pxPerM: 96, resting: true }, "and at once on another screen");
});
