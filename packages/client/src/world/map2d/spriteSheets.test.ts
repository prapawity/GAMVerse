import assert from "node:assert/strict";
import { test } from "node:test";
import { SpriteSheets } from "./spriteSheets";

test("thousands of pictures share a few sheets, with air between them, and a large one has its own", () => {
  const made: { width: number; height: number }[] = [], sheets = new SpriteSheets((width, height) => { const sheet = { width, height }; made.push(sheet); return sheet; });
  const places = Array.from({ length: 2400 }, (_, i) => { const width = 8 + (i * 7) % 60, height = 6 + (i * 13) % 70; return { ...sheets.place(width, height), width, height }; });
  const pixels = places.reduce((sum, { width, height }) => sum + width * height, 0);
  assert.ok(made.length * 1024 * 1024 < pixels * 2, `${made.length} sheets for ${pixels} pixels`);
  for (const sheet of made) {
    const taken = new Uint8Array(sheet.width * sheet.height);
    for (const { left, top, width, height } of places.filter(({ canvas }) => canvas === sheet)) {
      assert.ok(left + width < sheet.width + 1 && top + height < sheet.height + 1);
      for (let y = top; y < Math.min(sheet.height, top + height + 1); y += 1) for (let x = left; x < Math.min(sheet.width, left + width + 1); x += 1) { const at = y * sheet.width + x; assert.equal(taken[at], 0); taken[at] = 1; }
    }
  }
  const large = sheets.place(700, 90);
  assert.deepEqual([large.canvas, large.left, large.top], [{ width: 700, height: 90 }, 0, 0]);
});
