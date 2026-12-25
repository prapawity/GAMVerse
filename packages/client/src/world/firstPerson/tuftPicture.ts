import { artNoise, hexRgb, toneRgb, type Rgb } from "@gammyverse/shared";
import { dot, type Picture } from "./skyPicture";

// Grass and flowers as small pictures of 1/32 m per dot, like everything else. Row 0 is the top.

/** One sheet: grass in the first row, the same grass with a flower in the second. */
export const TUFT_SHEET = { columns: 4, rows: 2, widthPx: 20, heightPx: 16 } as const;
const GREENS = ["#2f7030", "#3f8a37", "#57a543", "#7cbd52"].map(hexRgb), FLOWERS = ["#f4c430", "#e8543f", "#f7f3e6", "#8b5fd0"].map(hexRgb), EYES = ["#8a5a1c", "#f4c430", "#f4c430", "#f7e27a"].map(hexRgb);

export function paintTufts(): Picture {
  const { columns, rows, widthPx, heightPx } = TUFT_SHEET, width = columns * widthPx, height = rows * heightPx, data = new Uint8Array(width * height * 4);
  for (let row = 0; row < rows; row += 1) for (let column = 0; column < columns; column += 1) {
    const put = (x: number, up: number, colour: Rgb) => { const px = Math.round(x), y = Math.round(up); if (px >= 0 && px < widthPx && y >= 0 && y < heightPx) dot(data, ((row + 1) * heightPx - 1 - y) * width + column * widthPx + px, colour); };
    const chance = (i: number, what: number) => artNoise(column + row * 9, i, what, 41), blades = row ? 7 : 10;
    // Dark blades behind, light ones before; each bends outward and ends in a point.
    for (let i = 0; i < blades; i += 1) {
      const root = (i / (blades - 1)) * 2 - 1, order = (i * 7) % blades, high = heightPx * (0.42 + (1 - Math.abs(root)) * 0.26 + chance(i, 1) * 0.22) * (row ? 0.75 : 1), lean = root * 3.6 + (chance(i, 2) - 0.5) * 3, tone = GREENS[Math.min(3, Math.floor((order / blades) * 4))]!;
      for (let up = 0; up < high; up += 1) {
        const share = up / high, x = widthPx / 2 + root * widthPx * 0.27 + lean * share * share;
        put(x, up, up < 2 ? toneRgb(tone, 0.8) : tone);
        if (share < 0.55) put(x + 1, up, toneRgb(tone, 0.86));
      }
    }
    if (!row) continue;
    const top = heightPx - 4, middle = widthPx / 2 + (chance(0, 5) - 0.5) * 3, petal = FLOWERS[column]!;
    for (let up = 2; up < top; up += 1) put(middle, up, GREENS[1]!);
    for (let dy = -2; dy <= 2; dy += 1) for (let dx = -2; dx <= 2; dx += 1) if (Math.abs(dx) + Math.abs(dy) < 4) put(middle + dx, top + dy, Math.abs(dx) + Math.abs(dy) === 0 ? EYES[column]! : dy < 0 ? toneRgb(petal, 0.84) : petal);
  }
  return { width, height, data };
}
