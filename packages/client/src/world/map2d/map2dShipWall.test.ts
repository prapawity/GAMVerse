import assert from "node:assert/strict";
import { test } from "node:test";
import { shipWallFaceParts } from "./map2dShipWall";

test("a plain wall face gets panel seams, a baseboard and a top lip", () => {
  const parts = shipWallFaceParts("#a0b0c0", 4, 2.5, 240, 90, false);
  const seams = parts.filter((part) => part.w === 1 && part.h === 90);
  assert.equal(seams.length, 3, "seams every 1.2 m along a 4 m wall");
  assert.ok(parts.some((part) => part.y > 80 && part.w === 240), "baseboard along the bottom");
});

test("a glazed wall draws a window band between sill and head instead of seams", () => {
  const parts = shipWallFaceParts("#a0b0c0", 4, 2.5, 240, 90, true);
  const glass = parts.find((part) => part.color === "#1d2c4a")!;
  assert.ok(glass, "has glass");
  assert.ok(Math.abs(glass.x - 18) < 0.01 && Math.abs(glass.w - 204) < 0.01, "0.3 m side posts");
  assert.ok(Math.abs(glass.y - 90 * (1 - 2.05 / 2.5)) < 0.01, "head at 2.05 m");
  assert.equal(parts.filter((part) => part.w === 1 && part.h === 90).length, 0);
});

test("wall faces are darker than every room floor, so walls sit below floors and props in value", async () => {
  const { NIGHT_FLOORS } = await import("./map2dPalette");
  const luminance = (hex: string) => { const v = Number.parseInt(hex.slice(1), 16); return 0.2126 * (v >> 16 & 255) + 0.7152 * (v >> 8 & 255) + 0.0722 * (v & 255); };
  const face = shipWallFaceParts("#e9c46a", 4, 2.5, 240, 90, false)[0]!.color;
  for (const floor of NIGHT_FLOORS) assert.ok(luminance(face) < luminance(floor), `${face} darker than ${floor}`);
});
