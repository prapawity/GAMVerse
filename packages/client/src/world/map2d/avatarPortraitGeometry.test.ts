import assert from "node:assert/strict";
import test from "node:test";
import { map2dHeadRadiusPx, map2dNamePillTopPx, NAME_PILL_HEIGHT_PADDING_PX, portraitCropRect } from "./avatarPortraitGeometry";

test("ground markers stay readable without growing beyond the avatar at overview zoom", () => {
  assert.equal(map2dHeadRadiusPx(12), 4);
  assert.equal(map2dHeadRadiusPx(1), 4);
  assert.equal(map2dHeadRadiusPx(80), 15);
});
test("preview crop selects the head rather than the complete character", () => {
  assert.deepEqual(portraitCropRect(64, 64), { x: 13, y: 9, width: 38, height: 26 });
  assert.deepEqual(portraitCropRect(128, 128), { x: 26, y: 18, width: 76, height: 52 });
});

test("names sit wholly above the full character even at low zoom", () => {
  const gapPx = (abovePx: number, fontPx: number) => 100 - abovePx - (map2dNamePillTopPx(100, abovePx, fontPx) + fontPx + NAME_PILL_HEIGHT_PADDING_PX);
  assert.equal(gapPx(14, 10), 10);
  assert.equal(gapPx(130, 16), 10);
});
