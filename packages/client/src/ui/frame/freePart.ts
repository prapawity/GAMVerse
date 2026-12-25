/** Where the map is really seen: its box without what lies on it. The figure of the person, and the colleague they have chosen, belong there. Pure numbers. */
export interface PixelBox { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number }
export interface MapPoint { readonly x: number; readonly z: number }

const area = (box: PixelBox) => Math.max(0, box.right - box.left) * Math.max(0, box.bottom - box.top);

/** The largest box of the map that no cover touches. Covers are cards, panels and faces, in px of the map. */
export function freePart(map: PixelBox, covers: readonly PixelBox[]): PixelBox {
  let parts: PixelBox[] = [map];
  for (const cover of covers) {
    parts = parts.flatMap((part) => {
      if (cover.left >= part.right || cover.right <= part.left || cover.top >= part.bottom || cover.bottom <= part.top) return [part];
      return [{ ...part, right: cover.left }, { ...part, left: cover.right }, { ...part, bottom: cover.top }, { ...part, top: cover.bottom }].filter((rest) => area(rest) > 0);
    });
  }
  return parts.reduce((best, part) => area(part) > area(best) ? part : best, { left: map.left, top: map.top, right: map.left, bottom: map.top });
}

export interface MapSight { /** The place of the map that stands in the middle of the free part. */ readonly at: MapPoint; /** px of the screen per metre */ readonly pxPerM: number }

/** A figure and its name need this much room around the feet (px). */
export const FIGURE_ROOM_PX = { side: 72, above: 150, below: 40 };

/**
 * Shows me, and the colleague I have chosen, inside the free part. The map keeps its size as long as both fit; else it steps back
 * through the sizes given (large to small). If they are too far apart even then, I stay in view and the colleague is told by words.
 */
export function sightOf(free: PixelBox, me: MapPoint, chosen: MapPoint | null, sizes: readonly number[]): MapSight & { readonly both: boolean } {
  const width = free.right - free.left - 2 * FIGURE_ROOM_PX.side, height = free.bottom - free.top - FIGURE_ROOM_PX.above - FIGURE_ROOM_PX.below;
  // The figure stands above its feet, so the middle of what must be seen lies higher than the feet.
  const lift = (FIGURE_ROOM_PX.above - FIGURE_ROOM_PX.below) / 2;
  if (chosen) {
    const fits = sizes.find((size) => Math.abs(chosen.x - me.x) * size <= width && Math.abs(chosen.z - me.z) * size <= height);
    if (fits) return { at: { x: (me.x + chosen.x) / 2, z: (me.z + chosen.z) / 2 - lift / fits }, pxPerM: fits, both: true };
  }
  return { at: { x: me.x, z: me.z - lift / sizes[0] }, pxPerM: sizes[0], both: false };
}
