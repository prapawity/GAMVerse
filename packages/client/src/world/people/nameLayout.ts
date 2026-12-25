export type NameRect = { leftPx: number; topPx: number; widthPx: number; heightPx: number };
export type NameCandidate = {
  sessionId: string; text: string; xPx: number; topPx: number; widthPx: number; heightPx: number;
  local: boolean; speaking: boolean; handRaised: boolean;
};
export type NamePlacement = NameRect & { sessionId: string; text: string };
type Viewport = { widthPx: number; heightPx: number };
const NAME_COLLISION_GAP_PX = 3;
const LOCAL_NAME_PRIORITY = 3;
const SPEAKING_NAME_PRIORITY = 2;
const RAISED_NAME_PRIORITY = 1;
const ORDINARY_NAME_PRIORITY = 0;
const NAME_ELLIPSIS = "…";

export function fitName(text: string, maxWidthPx: number, measure: (text: string) => number): string {
  if (measure(text) <= maxWidthPx) return text;
  const characters = Array.from(text);
  while (characters.length > 0) {
    characters.pop();
    const fitted = characters.join("") + NAME_ELLIPSIS;
    if (measure(fitted) <= maxWidthPx) return fitted;
  }
  return measure(NAME_ELLIPSIS) <= maxWidthPx ? NAME_ELLIPSIS : "";
}
function namePriority(candidate: NameCandidate): number {
  if (candidate.local) return LOCAL_NAME_PRIORITY;
  if (candidate.speaking) return SPEAKING_NAME_PRIORITY;
  return candidate.handRaised ? RAISED_NAME_PRIORITY : ORDINARY_NAME_PRIORITY;
}
function compareCandidates(a: NameCandidate, b: NameCandidate): number {
  const priority = namePriority(b) - namePriority(a);
  if (priority !== 0) return priority;
  if (a.sessionId < b.sessionId) return -1;
  return a.sessionId === b.sessionId ? 0 : 1;
}
export function nameRectsOverlap(a: NameRect, b: NameRect, gapPx = NAME_COLLISION_GAP_PX): boolean {
  return a.leftPx < b.leftPx + b.widthPx + gapPx &&
    a.leftPx + a.widthPx + gapPx > b.leftPx &&
    a.topPx < b.topPx + b.heightPx + gapPx &&
    a.topPx + a.heightPx + gapPx > b.topPx;
}
function placeCandidate(candidate: NameCandidate, viewport: Viewport): NamePlacement | undefined {
  if (candidate.xPx < 0 || candidate.xPx > viewport.widthPx || candidate.topPx + candidate.heightPx < 0 ||
    candidate.topPx > viewport.heightPx || candidate.widthPx > viewport.widthPx || candidate.heightPx > viewport.heightPx) return undefined;
  return {
    sessionId: candidate.sessionId, text: candidate.text, widthPx: candidate.widthPx, heightPx: candidate.heightPx,
    leftPx: Math.max(0, Math.min(viewport.widthPx - candidate.widthPx, candidate.xPx - candidate.widthPx / 2)),
    topPx: Math.max(0, Math.min(viewport.heightPx - candidate.heightPx, candidate.topPx)),
  };
}
/** How many rows a name may move up when somebody stands in its place, before it is left out. */
const MAX_LIFTS = 3;
/** Names keep clear of people and of each other. The more important name chooses first; the next ones move up. */
export function layoutNames(candidates: readonly NameCandidate[], viewport: Viewport,
  obstacles: readonly NameRect[] = []): NamePlacement[] {
  const placed: NamePlacement[] = [];
  for (const candidate of [...candidates].sort(compareCandidates)) {
    for (let lift = 0; lift <= MAX_LIFTS; lift += 1) {
      const label = placeCandidate({ ...candidate, topPx: candidate.topPx - lift * (candidate.heightPx + NAME_COLLISION_GAP_PX) }, viewport);
      if (!label || obstacles.some(obstacle => nameRectsOverlap(label, obstacle, 0)) || placed.some(other => nameRectsOverlap(label, other))) continue;
      placed.push(label);
      break;
    }
  }
  return placed;
}

/** A name is small, so a press close beside it counts too. */
const NAME_PRESS_MARGIN_PX = 6;
/** Whose name was pressed, or null when none was meant. */
export function nameAt(names: Iterable<NameRect & { sessionId: string }>, xPx: number, yPx: number): string | null {
  let nearest: string | null = null, distancePx = NAME_PRESS_MARGIN_PX;
  for (const { sessionId, leftPx, topPx, widthPx, heightPx } of names) {
    const beside = Math.max(leftPx - xPx, xPx - leftPx - widthPx, topPx - yPx, yPx - topPx - heightPx, 0);
    if (beside > distancePx) continue;
    nearest = sessionId;
    distancePx = beside;
  }
  return nearest;
}
