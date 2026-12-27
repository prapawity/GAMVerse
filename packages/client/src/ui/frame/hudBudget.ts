import { freePart, type PixelBox } from "./freePart";

const area = (box: PixelBox) => (box.right - box.left) * (box.bottom - box.top);
export const overlaps = (a: PixelBox, b: PixelBox) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** Percentages of the entire window. The camera uses the same clear rectangle.
 * Count each covered pixel once, even where two parts of the HUD meet. */
export function hudUsage(window: PixelBox, covers: readonly PixelBox[]) {
  const inside = covers.map(box => ({
    left: Math.max(window.left, box.left), right: Math.min(window.right, box.right),
    top: Math.max(window.top, box.top), bottom: Math.min(window.bottom, box.bottom),
  })).filter(box => box.left < box.right && box.top < box.bottom);
  const xs = [...new Set(inside.flatMap(box => [box.left, box.right]))].sort((a, b) => a - b);
  inside.sort((a, b) => a.top - b.top);
  let covered = 0;
  for (let i = 1; i < xs.length; i++) {
    let bottom = window.top;
    for (const box of inside) {
      if (box.left >= xs[i] || box.right <= xs[i - 1]) continue;
      covered += (xs[i] - xs[i - 1]) * Math.max(0, box.bottom - Math.max(box.top, bottom));
      bottom = Math.max(bottom, box.bottom);
    }
  }
  const percent = 100 / area(window);
  return { covered: covered * percent, clear: area(freePart(window, inside)) * percent };
}
