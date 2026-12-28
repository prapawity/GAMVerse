/** Whole pixels of the screen or of a picture. `right` and `bottom` are the first ones outside. */
export type PixelRect = { left: number; top: number; right: number; bottom: number };

const overlap = (a: PixelRect, b: PixelRect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
export const areaOf = (rects: readonly PixelRect[]): number => rects.reduce((sum, { left, top, right, bottom }) => sum + (right - left) * (bottom - top), 0);

/** The smallest whole pixels around each rectangle, inside `bounds`. What lies outside of them is left out. */
export function wholePixels(rects: readonly PixelRect[], bounds: PixelRect): PixelRect[] {
  return rects.flatMap(({ left, top, right, bottom }) => {
    const rect = { left: Math.max(bounds.left, Math.floor(left)), top: Math.max(bounds.top, Math.floor(top)), right: Math.min(bounds.right, Math.ceil(right)), bottom: Math.min(bounds.bottom, Math.ceil(bottom)) };
    return rect.left < rect.right && rect.top < rect.bottom ? [rect] : [];
  });
}

/** Joins rectangles that overlap, so that no pixel is in two of them. */
export function withoutOverlap(rects: readonly PixelRect[]): PixelRect[] {
  const apart: PixelRect[] = [];
  for (let rect of rects) {
    for (let i = 0; i < apart.length;) {
      const other = apart[i]!;
      if (!overlap(rect, other)) { i += 1; continue; }
      rect = { left: Math.min(rect.left, other.left), top: Math.min(rect.top, other.top), right: Math.max(rect.right, other.right), bottom: Math.max(rect.bottom, other.bottom) };
      apart.splice(i, 1);
      // It has grown and may now touch one that it passed.
      i = 0;
    }
    apart.push(rect);
  }
  return apart;
}

/** Everything in `bounds` but the holes, as rectangles that do not overlap. The holes must not overlap either. */
export function around(bounds: PixelRect, holes: readonly PixelRect[]): PixelRect[] {
  const rows = [...new Set([bounds.top, bounds.bottom, ...holes.flatMap(({ top, bottom }) => [top, bottom])])].filter((y) => y >= bounds.top && y <= bounds.bottom).sort((a, b) => a - b);
  return rows.slice(1).flatMap((bottom, i) => {
    const top = rows[i]!, parts: PixelRect[] = [];
    let left = bounds.left;
    for (const hole of holes.filter((one) => one.top < bottom && one.bottom > top).sort((a, b) => a.left - b.left)) {
      if (hole.left > left) parts.push({ left, top, right: hole.left, bottom });
      left = Math.max(left, hole.right);
    }
    if (left < bounds.right) parts.push({ left, top, right: bounds.right, bottom });
    return parts;
  });
}
