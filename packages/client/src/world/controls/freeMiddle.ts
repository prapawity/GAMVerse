/** The part of the map that nothing covers, in px of the map. */
export interface FreeBox { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number }
export interface Offset { readonly x: number; readonly y: number }

/** After this time (s) two thirds of the way to the new middle are done; the map glides aside when a panel opens. */
const GLIDE_S = 0.07;
/** Nearer than this (px) it has arrived. */
const ARRIVED_PX = 0.5;
/** A free part smaller than this (px) shows no person, so the middle of the map stays the middle. */
const SMALLEST_PX = 120;

/** How far the middle of the free part lies from the middle of the map (px). */
export function middleOf(free: FreeBox | null, widthPx: number, heightPx: number): Offset {
  if (!free || free.right - free.left < SMALLEST_PX || free.bottom - free.top < SMALLEST_PX) return { x: 0, y: 0 };
  return { x: (free.left + free.right - widthPx) / 2, y: (free.top + free.bottom - heightPx) / 2 };
}

/** Keeps the own person in the middle of what can be seen, not behind a panel. */
export class FreeMiddle {
  free: FreeBox | null = null;
  private x = 0;
  private y = 0;

  /** The offset for this frame (px). Only what follows the own person uses it. */
  frame(widthPx: number, heightPx: number, deltaS: number, still: boolean): Offset {
    const want = middleOf(this.free, widthPx, heightPx), part = still ? 1 : 1 - Math.exp(-deltaS / GLIDE_S);
    this.x += (want.x - this.x) * part;
    this.y += (want.y - this.y) * part;
    if (Math.abs(want.x - this.x) < ARRIVED_PX && Math.abs(want.y - this.y) < ARRIVED_PX) { this.x = want.x; this.y = want.y; }
    return { x: this.x, y: this.y };
  }
}
