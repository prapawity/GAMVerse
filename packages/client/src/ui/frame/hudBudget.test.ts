import assert from "node:assert/strict";
import test from "node:test";
import { middleOf } from "../../world/controls/freeMiddle";
import { roomForDock } from "./frameRoom";
import { FIGURE_ROOM_PX, freePart, sightOf, type PixelBox } from "./freePart";
import { hudUsage, overlaps } from "./hudBudget";

const box = (left: number, top: number, right: number, bottom: number): PixelBox => ({ left, top, right, bottom });

test("only a wide free map has a dock beside a card, including a corner list", () => {
  assert.equal(roomForDock(1196, 100, null, "none", true), true);
  assert.equal(roomForDock(1195, 100, null, "none", true), false);
  assert.equal(roomForDock(1196, 150, null, "none", true), false);
  assert.equal(roomForDock(1440, 100, null, "list", true), true);
  assert.equal(roomForDock(1440, 100, "usual", "list", true), false);
  assert.equal(roomForDock(1440, 100, null, "wide", true), false);
  assert.equal(roomForDock(390, 150, null, "none", false), true);
  assert.equal(roomForDock(390, 150, "usual", "none", false), false);
  assert.equal(roomForDock(390, 100, null, "none", true), false);
});

test("the budget uses the whole viewport and counts overlapping covers only once", () => {
  assert.deepEqual(hudUsage(box(0, 0, 100, 100), [box(0, 0, 20, 100), box(0, 80, 110, 100)]), { covered: 36, clear: 64 });
});

test("the desktop dock leaves the approved idle, walking, 3D and first-person map area", () => {
  for (const [rail, bar, dock, max, min] of [[96, 90, 380, 20, 74], [96, 90, 800, 20, 74], [144, 120, 580, 26, 64]]) {
    const bottom = 900 - bar;
    const usage = hudUsage(box(0, 0, 1440, 900), [box(0, 0, rail, bottom), box(0, bottom, 1440, 900), box(1440 - 16 - dock, bottom - 64, 1424, bottom - 16)]);
    assert.ok(usage.covered <= max && usage.clear >= min, JSON.stringify(usage));
  }
});

test("at 390 by 844 the whole figure clears the dock and optional pad, including 150% letters", () => {
  const me = { x: 3, z: 5 }, { side, above, below } = FIGURE_ROOM_PX;
  // Phone top and media bar bounds at normal and large type. Coordinates below are in the stage.
  for (const [top, bar, max, min] of [[62, 118, 28, 65], [75, 198, 42, 55]]) {
    const height = 844 - top - bar, stage = box(0, 0, 390, height);
    const dock = box(8, height - 56, 382, height - 8), pad = box(8, height - 168, 168, height - 64);
    const usage = hudUsage(box(0, -top, 390, height + bar), [box(0, -top, 390, 0), box(0, height, 390, height + bar), dock]);
    assert.ok(usage.covered <= max && usage.clear >= min, JSON.stringify(usage));
    for (const covers of [[dock], [dock, pad], [box(8, height - 150, 382, height - 8)]]) {
      const free = freePart(stage, covers);
      assert.equal(free.bottom, Math.min(...covers.map(part => part.top)));
      const sight = sightOf(free, me, [{ x: 4, z: 2 }], [64, 48, 32, 24]);
      const offset = middleOf(free, 390, height);
      const live = { x: 195 + offset.x, y: height / 2 + offset.y };
      const preview = { x: live.x + (me.x - sight.at.x) * sight.pxPerM, y: live.y + (me.z - sight.at.z) * sight.pxPerM };
      for (const { x, y } of [live, preview]) {
        const figure = box(x - side, y - above, x + side, y + below);
        assert.ok(figure.left >= 0 && figure.top >= 0 && figure.right <= 390 && figure.bottom <= height);
        assert.ok(covers.every(cover => !overlaps(figure, cover)), JSON.stringify({ figure, covers }));
      }
    }
  }
});
