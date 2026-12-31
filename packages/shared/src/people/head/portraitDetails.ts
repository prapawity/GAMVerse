import { cellColour, type ArtGrid } from "../../voxelArt/artGrid.js";
import { mixRgb } from "../../voxelArt/artColour.js";
import type { HeadPlace } from "./place.js";

/** Dye only hair voxels, preserving the face and the existing bands of light. */
export function portraitHair(grid: ArtGrid, at: HeadPlace, id: string, skin: Uint32Array) {
  const split = id === "character-supplied-07-04";
  if (!split && id !== "character-supplied-06-08") return;
  grid.cells.forEach((cell, i) => {
    if (!cell || cell === skin[i]) return;
    const x = i % grid.nx, y = Math.floor(i / (grid.nx * grid.nz)), z = Math.floor(i / grid.nx) % grid.nz;
    if (split ? x >= at.middle : y < at.bottom + 9) {
      grid.set(x, y, z, mixRgb(cellColour(cell), split ? 0x830e28 : 0xa0c944, 0.83));
    }
  });
}

/** Small costume details from the supplied portraits. All offsets are relative to the chin. */
export function portraitDetails(grid: ArtGrid, at: HeadPlace, id: string) {
  const { middle: m, bottom: b, front: f, side, width, left } = at;
  const key = id.slice(-5), ink = 0x1b1a28, steel = 0xb8c3cd;
  const patch = (x: number, y: number, w: number, h: number, c: number, depth = 1) =>
    grid.box(m + x, b + y, f + depth, w, h, 1, c);
  if (key === "05-02") {
    grid.softBox(left - 1, b + 5, at.back - 1, width + 2, 9, at.depth + 4, 2, ink);
    patch(-4, 12, 8, 1, 0x383548, 3);
  }
  if (key === "06-02") {
    grid.softBox(left, b, f, width, 4, 4, 1, 0x6c965b);
    for (const x of [-3, 2]) patch(x, 0, 1, 4, 0x476642, 4);
    patch(-4, 3, 8, 1, 0xabc780, 4);
  }
  if (key === "06-04" || key === "07-09") {
    const beak = key === "07-09";
    grid.softBox(m - 4, b + 1, f, 8, 5, 5, 1, beak ? 0xeaa935 : 0xe5958d);
    if (beak) patch(-2, 0, 4, 2, 0xe89426, 4);
    else for (const x of [-2, 1]) patch(x, 2, 1, 2, 0x63384a, 5);
  }
  if (side) return;
  if (["02-01", "02-04", "02-06", "02-08", "02-09", "02-10"].includes(key)) {
    patch(-6, 15, 12, 4, steel, 3);
    for (const x of [-5, 4]) patch(x, 16, 1, 1, 0x596376, 4);
    patch(-2, 16, 4, 1, ink, 4);
    patch(0, 17, 2, 1, ink, 4);
    if (key === "02-04") patch(2, 9, 8, 6, 0x26233a, 2);
  }
  if (key === "02-01") for (const x of [-10, 7]) for (const y of [3, 5, 7]) patch(x, y, 3, 1, 0x805046);
  if (key === "01-01") {
    patch(-2, 16, 5, 6, 0xf25719, 3);
    patch(-1, 17, 3, 4, 0xffcb32, 4);
    patch(0, 22, 2, 3, 0xff7f18, 3);
  }
  if (key === "05-05" || key === "05-10") {
    patch(-3, 6, 6, 2, ink);
    if (key === "05-05") for (const x of [-8, 6]) {
      patch(x, 4, 3, 1, ink);
      patch(x, 12, 2, 2, ink);
    }
  }
  if (key === "06-01") {
    patch(4, 13, 4, 3, 0x8c3330, 2);
    patch(6, 15, 3, 3, 0xa5403c, 3);
    for (const x of [-11, 9]) {
      patch(x, -3, 2, 7, 0xf5e9cd);
      patch(x, 1, 2, 2, 0xd53c26, 2);
    }
  }
  if (key === "10-01" || key === "10-09") {
    const spider = key === "10-01";
    grid.softBox(left, b, f, width, 15, 4, 2, spider ? 0xc73639 : 0xa82e2d);
    for (const sign of [-1, 1]) {
      for (let i = 0; i < 7; i++) {
        const x = sign * (i + 2) - (sign < 0 ? 1 : 0);
        const height = spider ? 4 + Math.floor(i / 2) : 9 - Math.abs(i - 3);
        patch(x, 9 - Math.floor(height / 2), 1, height, ink, 4);
        if (i > 0 && i < 6) patch(x, 8, 1, spider ? 1 + Math.floor(i / 2) : 2, 0xfff5de, 5);
      }
    }
    if (spider) {
      patch(-1, 2, 1, 13, 0x762230, 4);
      patch(-7, 4, 14, 1, 0x762230, 4);
    }
  }
}
