import { MAP2D_REFERENCE_SCALE_PX_PER_M } from "../../world/map2d/constants";
import { map2dFigureRoom } from "../../world/map2d/map2dFigureRoom";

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

/** The default live map at normal letters. The preview uses the same geometry at each available zoom. */
export const FIGURE_ROOM_PX = map2dFigureRoom(MAP2D_REFERENCE_SCALE_PX_PER_M, 1);
const PREVIEW_TAG_EXTRA_PX = 12; // The kit's large name tag is taller than the canvas label.
const PREVIEW_FOOT_GAP_PX = 8; // Leave a gap above the walking pad even after the map translation rounds.

/**
 * Shows me and the others that matter now, the chosen colleague or my talk, inside the free part. The map keeps its size as long as all
 * fit; else it steps back through the sizes given (large to small). If they are too far apart even then, I stay in view and the panel
 * says by words where the colleague is.
 */
export function sightOf(free: PixelBox, me: MapPoint, others: readonly MapPoint[], sizes: readonly number[]): MapSight & { readonly all: boolean } {
  const width = free.right - free.left, height = free.bottom - free.top;
  const xs = [me, ...others].map((point) => point.x), zs = [me, ...others].map((point) => point.z), left = Math.min(...xs), right = Math.max(...xs), far = Math.min(...zs), near = Math.max(...zs);
  const options = sizes.map(pxPerM => {
    const room = map2dFigureRoom(pxPerM, 1);
    const above = room.above + PREVIEW_TAG_EXTRA_PX, below = room.below + PREVIEW_FOOT_GAP_PX;
    return { pxPerM, w: width - 2 * room.side, h: height - above - below, lift: (above - below) / 2 };
  });
  const both = options.find(({ pxPerM, w, h }) => (right - left) * pxPerM <= w && (near - far) * pxPerM <= h);
  const { pxPerM, lift } = both ?? options.find(({ w, h }) => w >= 0 && h >= 0) ?? options[options.length - 1];
  const center = both ? { x: (left + right) / 2, z: (far + near) / 2 } : me;
  return { at: { x: center.x, z: center.z - lift / pxPerM }, pxPerM, all: !!both };
}
