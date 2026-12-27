import type { FreeBox } from "../controls/freeMiddle";
import type { Map2dPlayer } from "./map2dAvatarVisual";
import { map2dFigureRoom } from "./map2dFigureRoom";
import { worldToScreen, type Map2dProjection } from "./map2dProjection";

/** Names retain their 16 px (or chosen larger) letters while bodies zoom out. */
const MIN_TALK_SCALE_PX_PER_M = 24;
const FIT_STEPS = 24;

type Person = Pick<Map2dPlayer, "x" | "z" | "rotation" | "characterId" | "thing" | "renderElevationM"> & { nameWidthPx?: number };
type Projected = { person: Person; x: number; y: number };

function extent(people: readonly Projected[], pxPerM: number, lettersScale: number) {
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  for (const { person, x, y } of people) {
    const room = map2dFigureRoom(pxPerM, lettersScale, person, person.nameWidthPx);
    left = Math.min(left, x * pxPerM - room.side);
    right = Math.max(right, x * pxPerM + room.side);
    top = Math.min(top, y * pxPerM - room.above);
    bottom = Math.max(bottom, y * pxPerM + room.below);
  }
  return { left, right, top, bottom };
}

/** Fits the followed person and talk in the uncovered map. If the talk cannot fit, the own person has priority. */
export function frameMap2dPeople(projection: Map2dProjection, free: FreeBox, local: Person, others: readonly Person[], lettersScale: number): void {
  const widthPx = free.right - free.left, heightPx = free.bottom - free.top;
  if (widthPx <= 0 || heightPx <= 0) return;
  const wantedPxPerM = projection.pxPerM, minimumPxPerM = Math.min(MIN_TALK_SCALE_PX_PER_M, wantedPxPerM);
  // Project the ground height only once per person, independent of the zoom search.
  const unit = { ...projection, center: { x: 0, z: 0 }, pxPerM: 1, widthPx: 0, heightPx: 0 };
  const together = [local, ...others].map(person => ({ person, ...worldToScreen(unit, person, person.renderElevationM) }));
  const fits = (people: readonly Projected[], scale: number) => {
    const box = extent(people, scale, lettersScale);
    return box.right - box.left <= widthPx && box.bottom - box.top <= heightPx;
  };
  const people = fits(together, minimumPxPerM) ? together : [together[0]];
  let low = minimumPxPerM, high = wantedPxPerM;
  if (fits(people, high)) low = high;
  else for (let step = 0; step < FIT_STEPS; step += 1) {
    const middle = (low + high) / 2;
    if (fits(people, middle)) low = middle;
    else high = middle;
  }
  const box = extent(people, low, lettersScale);
  projection.pxPerM = low;
  projection.center.x = (box.left + box.right + projection.widthPx - free.left - free.right) / (2 * low);
  projection.center.z = (box.top + box.bottom + projection.heightPx - free.top - free.bottom) / (2 * low);
}
