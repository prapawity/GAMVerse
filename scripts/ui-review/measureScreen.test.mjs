import assert from "node:assert/strict";
import test from "node:test";
import { contrastRatio, gapBetween, laidOver, parseColour, targetGap, textsOverlap } from "./measureScreen.mjs";

test("colours are read in every form a browser gives", () => {
  assert.deepEqual(parseColour("rgb(35, 17, 10)"), [35, 17, 10, 1]);
  assert.deepEqual(parseColour("rgba(0, 0, 0, 0.5)"), [0, 0, 0, 0.5]);
  assert.deepEqual(parseColour("color(srgb 1 0 0 / 0.25)"), [255, 0, 0, 0.25]);
  assert.equal(parseColour("transparent-ish"), null);
});

test("contrast follows WCAG 2 and does not depend on the order", () => {
  assert.equal(contrastRatio([0, 0, 0], [255, 255, 255]), 21);
  assert.equal(contrastRatio([80, 90, 100], [80, 90, 100]), 1);
  // #767676 on white is the known grey that just reaches 4.5.
  assert.equal(contrastRatio([118, 118, 118], [255, 255, 255]).toFixed(2), "4.54");
  assert.equal(contrastRatio([255, 255, 255], [118, 118, 118]).toFixed(2), "4.54");
});

test("a half transparent colour takes half of what lies below", () => {
  assert.deepEqual(laidOver([0, 0, 0, 0.5], [200, 100, 50, 1]), [100, 50, 25, 1]);
});

test("the gap between two targets counts straight and diagonal distance", () => {
  const at = (left, top) => ({ left, top, right: left + 10, bottom: top + 10 });
  assert.equal(gapBetween(at(0, 0), at(18, 0)), 8);
  assert.equal(gapBetween(at(0, 0), at(5, 5)), 0);
  assert.equal(gapBetween(at(0, 0), at(13, 14)), 5);
});

test("a partly scrolled People tool ends at the list edge, and real gaps to the pager still count", () => {
  const own = { left: 20, right: 180, top: 400, bottom: 450 };
  const tool = { ...own, own, scrolls: true, bottom: 420 };
  const pager = { own: { left: 20, right: 130, top: 428, bottom: 478 }, scrolls: false };
  assert.equal(gapBetween(own, pager.own), 0);
  assert.equal(targetGap(tool, pager), 8);
  assert.equal(targetGap(pager, { ...tool, bottom: 421 }), 7);
  assert.equal(targetGap({ ...tool, scrolls: false }, pager), 0);
});

test("two texts lie on each other when their letters meet, not when only their lines touch", () => {
  const line = (left, top, width) => ({ left, top, right: left + width, bottom: top + 24 });
  assert.equal(textsOverlap(line(270, 0, 49), line(313, 0, 49)), true, "16:00 and 18:00 on a phone");
  assert.equal(textsOverlap(line(260, 0, 49), line(313, 0, 49)), false);
  assert.equal(textsOverlap(line(0, 0, 100), line(0, 20, 100)), false, "one line below the other");
});
