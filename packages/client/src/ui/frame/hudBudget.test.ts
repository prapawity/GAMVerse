import assert from "node:assert/strict";
import test from "node:test";
import { middleOf } from "../../world/controls/freeMiddle";
import { facesWidth, roomForDock } from "./frameRoom";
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

test("the phone preview keeps both people and their names between the faces and the dock", () => {
  const me = { x: 20.8, z: -10.55 }, peer = { x: 19.45, z: -12.8 };
  const height = 196, free = box(0, 0, 390, height);
  const sight = sightOf(free, me, [peer], [64, 48, 32, 24]);
  assert.ok(FIGURE_ROOM_PX.above >= 160 && FIGURE_ROOM_PX.side >= 50);
  assert.equal(sight.all, true);
  const scale = sight.pxPerM / 32, mapTop = Math.round(height / 2 - sight.at.z * sight.pxPerM);
  assert.ok(mapTop + peer.z * sight.pxPerM - 46 * scale - 42 >= 0);
  assert.ok(mapTop + me.z * sight.pxPerM + 14 * scale <= height);
});

test("the large-letter phone talk leaves a real gap above the walking pad", () => {
  // At 150% the media tools leave 295 px above the pad. These are the actual
  // preview talk positions and sprite bounds, independent of FIGURE_ROOM_PX.
  const me = { x: 20.8, z: -10.55 }, others = [{ x: 19.45, z: -12.8 }, { x: 22.15, z: -12.8 }];
  for (const height of [295, 307, 340]) {
    const free = box(0, 0, 390, height), sight = sightOf(free, me, others, [64, 48, 32, 24]);
    const scale = sight.pxPerM / 32;
    // StillMap rounds the map translation before positioning the sprite.
    const mapTop = Math.round(height / 2 - sight.at.z * sight.pxPerM);
    const spriteBottom = mapTop + me.z * sight.pxPerM + (76 - 62) * scale;
    assert.ok(height - spriteBottom >= 8, JSON.stringify({ height, spriteBottom, gap: height - spriteBottom }));
  }
});

test("the talk list, one card and optional panels fit the desktop budgets at their design bounds", () => {
  const screen = box(0, 0, 1440, 900), bottom = 810;
  const frame = [box(0, 0, 96, bottom), box(0, bottom, 1440, 900), box(1188, 12, 1428, 124)];
  for (const [panel, max, min] of [[0, 28, 52], [440, 56, 40], [624, 68, 30]]) {
    const left = 96 + panel;
    const card = box(left + 16, bottom - 112, Math.min(left + 16 + 820, 1424), bottom - 16);
    const side = panel ? box(96, 0, left, bottom) : box(1044, bottom - 64, 1424, bottom - 16);
    const usage = hudUsage(screen, [...frame, card, side]);
    assert.ok(usage.covered <= max && usage.clear >= min, JSON.stringify({ panel, usage }));
  }
});

test("a 150 px meeting question leaves the phone map budget with the media bar intact", () => {
  const screen = box(0, 0, 390, 844), bottom = 844 - 220;
  const usage = hudUsage(screen, [box(0, 0, 390, 62), box(0, bottom, 390, 844), box(8, bottom - 158, 382, bottom - 8)]);
  assert.ok(usage.covered <= 54 && usage.clear >= 45, JSON.stringify(usage));
});

test("my camera preview and the compact roster leave the map budget and my whole figure clear", () => {
  for (const phone of [false, true]) {
    const width = phone ? 390 : 1440, height = phone ? 844 : 900;
    const top = phone ? 62 : 0, bottom = height - (phone ? 174 : 90), rail = phone ? 0 : 96;
    const previewWidth = facesWidth("preview", width);
    assert.ok(previewWidth <= (phone ? 120 : 240));
    const preview = box(width - previewWidth - 12, 12, width - 12, 12 + (phone ? 90 : 135 + 8 + 112));
    const stage = box(rail, 0, width, bottom - top), dock = box(width - (phone ? 374 : 380) - 8, stage.bottom - 56, width - 8, stage.bottom - 8);
    const usage = hudUsage(box(0, -top, width, height - top), [box(0, -top, width, 0), box(0, stage.bottom, width, height - top), box(0, 0, rail, stage.bottom), preview, dock]);
    assert.ok(usage.covered <= (phone ? 45 : 30) && usage.clear >= (phone ? 45 : 55), JSON.stringify({ phone, usage }));
    const free = freePart(stage, [preview, dock]), x = (free.left + free.right) / 2, y = (free.top + free.bottom) / 2;
    const figure = box(x - FIGURE_ROOM_PX.side, y - FIGURE_ROOM_PX.above, x + FIGURE_ROOM_PX.side, y + FIGURE_ROOM_PX.below);
    assert.ok(!overlaps(figure, preview) && !overlaps(figure, dock));
  }
});
