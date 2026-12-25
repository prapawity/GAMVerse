import { nameRectsOverlap, type NameCandidate, type NamePlacement, type NameRect } from "../people/nameLayout";

// Names at eye level. All heads of the map lie on one line there, so not everybody can have their name over the head:
// near people always have it, far ones only when they matter, and nothing covers a door sign or a face.

/** Within this distance everybody has their name. */
export const NAMES_NEAR_M = 8;
/** So many of the others, the nearest first. */
export const NAMES_FAR_COUNT = 2;
/** Who is at most this far from the middle of the picture is looked at, as a share of its width. */
const LOOKED_AT_SHARE = 0.05;
/** The upper part of the picture belongs to the panels of voices and the small map. */
const FREE_BELOW_TOP = 0.2, LIFTS = 2, GAP_PX = 6, CHEST_STEPS = 3;
/** Below this share of the height lie the tools; the name of somebody right before the eyes stays over them. */
const FREE_ABOVE_TOOLS = 0.8;
/** The corner at the lower right belongs to the buttons of the view. */
const TOOLS_CORNER_PX = { width: 280, height: 316 };
/** A name that floats higher than this over its head gets a line down to it. */
const LINE_FROM_PX = 14;

export type EyeLevelName = NameCandidate & {
  distanceM: number;
  /** Where the head begins in the picture, and where the chin is. */
  headTopPx: number; chinPx: number;
  seated: boolean;
};
export type EyeLevelPlacement = NamePlacement & { line?: { xPx: number; fromPx: number; toPx: number } };
type Viewport = { widthPx: number; heightPx: number };

export const isLookedAt = (xPx: number, viewport: Viewport): boolean => Math.abs(xPx - viewport.widthPx / 2) < viewport.widthPx * LOOKED_AT_SHARE;

/** Whose name is worth its place. */
export function namesWorthShowing(names: readonly EyeLevelName[], viewport: Viewport): EyeLevelName[] {
  const byDistance = [...names].sort((a, b) => a.distanceM - b.distanceM), far = byDistance.filter((name) => name.distanceM > NAMES_NEAR_M);
  const middle = far.filter((name) => isLookedAt(name.xPx, viewport)).sort((a, b) => Math.abs(a.xPx - viewport.widthPx / 2) - Math.abs(b.xPx - viewport.widthPx / 2))[0], chosen = new Set(far.slice(0, NAMES_FAR_COUNT));
  return byDistance.filter((name) => name.distanceM <= NAMES_NEAR_M || chosen.has(name) || name === middle || name.speaking || name.handRaised);
}

/** Upper edges to try for a name, the best first. */
function places({ topPx, xPx, widthPx, heightPx, headTopPx, chinPx, seated, distanceM }: EyeLevelName, viewport: Viewport): number[] {
  const besideTools = xPx + widthPx / 2 > viewport.widthPx - TOOLS_CORNER_PX.width, free = besideTools ? viewport.heightPx - TOOLS_CORNER_PX.height : viewport.heightPx * FREE_ABOVE_TOOLS;
  const row = heightPx + GAP_PX, lowest = free - heightPx, first = Math.min(lowest, chinPx + GAP_PX), down = first + row <= lowest ? row : -row, chest = Array.from({ length: CHEST_STEPS }, (_, i) => first + i * down), over = Array.from({ length: LIFTS + 1 }, (_, i) => topPx - i * row).filter((top) => top > viewport.heightPx * FREE_BELOW_TOP);
  // Across a table the face is what one wants to see, and near heads reach into the panels above.
  if (distanceM <= NAMES_NEAR_M && (seated || headTopPx < viewport.heightPx * FREE_BELOW_TOP + heightPx)) return chest;
  return [...over.slice(0, 1), ...chest.slice(0, 1), ...over.slice(1), ...chest.slice(1)];
}

/** Places every name that is worth it; door signs and names that are already placed stay free. */
export function arrangeEyeLevelNames(names: readonly EyeLevelName[], viewport: Viewport, signs: readonly NameRect[]): EyeLevelPlacement[] {
  const placed: EyeLevelPlacement[] = [], weight = (name: EyeLevelName) => (name.distanceM <= NAMES_NEAR_M ? 0 : isLookedAt(name.xPx, viewport) ? 1 : 2);
  const inTurn = namesWorthShowing(names, viewport).sort((a, b) => weight(a) - weight(b) || Number(b.speaking) - Number(a.speaking) || a.distanceM - b.distanceM);
  for (const name of inTurn) for (const topPx of places(name, viewport)) {
    const leftPx = Math.max(0, Math.min(viewport.widthPx - name.widthPx, name.xPx - name.widthPx / 2)), rect: EyeLevelPlacement = { sessionId: name.sessionId, text: name.text, leftPx, topPx, widthPx: name.widthPx, heightPx: name.heightPx };
    if (topPx < 0 || topPx + name.heightPx > viewport.heightPx || signs.some((sign) => nameRectsOverlap(rect, sign, GAP_PX)) || placed.some((other) => nameRectsOverlap(rect, other, GAP_PX))) continue;
    const bottomPx = topPx + name.heightPx;
    if (name.headTopPx - bottomPx > LINE_FROM_PX + GAP_PX) rect.line = { xPx: Math.max(leftPx + GAP_PX, Math.min(leftPx + name.widthPx - GAP_PX, name.xPx)), fromPx: bottomPx, toPx: name.headTopPx - 2 };
    placed.push(rect);
    break;
  }
  return placed;
}
