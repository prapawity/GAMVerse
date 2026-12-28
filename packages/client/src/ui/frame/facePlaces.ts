import type { FrameState, TalkPerson } from "./frameState";

/** A paused local camera still has a tile. A minimized screen still belongs to the talk. */
export const anyCamera = ({ camera, talk }: Pick<FrameState, "camera" | "talk">): boolean =>
  camera.state === "on" || camera.state === "lost" || !!talk?.people.some(person => person.camera);
/** My camera alone needs only a preview beside the compact roster. */
export const onlyMyCamera = ({ camera, talk }: Pick<FrameState, "camera" | "talk">): boolean =>
  (camera.state === "on" || camera.state === "lost") && !talk?.people.some(person => person.camera);
export const hasShare = ({ shared, share }: Pick<FrameState, "shared" | "share">): boolean =>
  shared !== null || share?.state === "on" || share?.state === "lost";

/** How many faces fit, and who gets a place when not everybody does. Pure; Faces.tsx measures and draws. */
export interface FaceGrid { readonly columns: number; readonly places: number }

const GAP_PX = 8, MORE_BUTTON_REM = 3.4, SMALLEST_FACE_REM = { slim: 6.8, wide: 7.6 }, ONE_COLUMN_MOST = 3;

/** people: with me. The row of the buttons is kept free when foot says so, or when not everybody fits ("2 more"). */
export function faceGrid(heightPx: number, remPx: number, look: "slim" | "wide", people: number, foot = false): FaceGrid {
  const columns = look === "slim" || people <= ONE_COLUMN_MOST ? 1 : 2, smallest = SMALLEST_FACE_REM[look] * remPx;
  const rows = (room: number) => Math.max(1, Math.floor((room + GAP_PX) / (smallest + GAP_PX)));
  const besideFoot = heightPx - MORE_BUTTON_REM * remPx - GAP_PX, all = rows(foot ? besideFoot : heightPx) * columns;
  return { columns, places: people <= all ? people : Math.max(1, rows(besideFoot) * columns) };
}

/** A camera sends 16 by 9; below this width (px) a large face is no longer large. */
const PICTURE_SHAPE = 16 / 9, LARGE_FACE_LEAST_PX = 220;
/** The faces in place of the map: as many columns as make the pictures largest. */
export function largeGrid(widthPx: number, heightPx: number, people: number): FaceGrid {
  const faceWidth = (columns: number) => Math.min((widthPx + GAP_PX) / columns - GAP_PX, ((heightPx + GAP_PX) / Math.ceil(people / columns) - GAP_PX) * PICTURE_SHAPE);
  let columns = 1;
  for (let more = 2; more <= people; more++) if (faceWidth(more) > faceWidth(columns)) columns = more;
  if (faceWidth(columns) >= LARGE_FACE_LEAST_PX) return { columns, places: people };
  const most = Math.max(1, Math.floor((widthPx + GAP_PX) / (LARGE_FACE_LEAST_PX + GAP_PX))), rows = Math.max(1, Math.floor((heightPx + GAP_PX) / (LARGE_FACE_LEAST_PX / PICTURE_SHAPE + GAP_PX)));
  return { columns: Math.min(most, people), places: Math.min(people, most * rows) };
}

/** The one large face of a phone: who speaks now, else who spoke last. */
export function largeFace(people: readonly TalkPerson[], before: string | null): string | null {
  const now = people.find((person) => person.id === before);
  return (now?.talking ? now : people.find((person) => person.talking) ?? now ?? people[0])?.id ?? null;
}

const rank = (person: TalkPerson) => person.talking ? 2 : person.handUp ? 1 : 0;

/**
 * The faces to show, my own not counted. Everybody keeps their place, so nothing jumps while somebody talks. Only when there are more
 * people than places does a hidden speaker, or a raised hand, take the place of the last one who does neither.
 */
export function shownFaces(people: readonly TalkPerson[], places: number, before: readonly string[]): readonly string[] {
  if (people.length <= places) return before.length === people.length && people.every((person, at) => person.id === before[at]) ? before : people.map((person) => person.id);
  const byId = new Map(people.map((person) => [person.id, person])), most = Math.max(0, places);
  const shown = before.filter((id) => byId.has(id)).slice(0, most);
  const waiting = people.filter((person) => !shown.includes(person.id));
  // Free places first, the important ones in front.
  while (shown.length < most && waiting.length > 0) shown.push(waiting.splice(waiting.reduce((best, person, at) => rank(person) > rank(waiting[best]) ? at : best, 0), 1)[0].id);
  for (const person of waiting.sort((a, b) => rank(b) - rank(a))) {
    const last = shown.reduce((found, id, at) => rank(byId.get(id)!) < rank(person) ? at : found, -1);
    if (last >= 0) shown[last] = person.id;
  }
  return shown.length === before.length && shown.every((id, at) => id === before[at]) ? before : shown;
}

const TOOL_STEP_PX = 58, STRIP_TILE_PX = 160, PHONE_TILE_PX = 104;
const STRIP_PEERS = 5, MINI_PEERS = 1, SIDE_CONTROLS = 3, PAGE_CONTROLS = 2;
export const STACK_CONTROLS_BELOW_PX = 620;

/** Keep space for the local camera. Arrows only take space if the unpaged row overflows. */
export function stripCapacity(widthPx: number, phone: boolean, mini: boolean, peers = Infinity) {
  if (mini) return MINI_PEERS;
  const stacked = widthPx < STACK_CONTROLS_BELOW_PX;
  const capacity = (tools: number) => Math.max(1, Math.min(STRIP_PEERS,
    Math.floor((widthPx - (stacked ? 0 : tools * TOOL_STEP_PX)) / (phone ? PHONE_TILE_PX : STRIP_TILE_PX)) - 1));
  const available = capacity(SIDE_CONTROLS);
  return peers <= available ? available : capacity(SIDE_CONTROLS + PAGE_CONTROLS);
}

/** Only remote peers are paginated. The last page clamps immediately when somebody leaves. */
export function participantPage(count: number, capacity: number, requested: number) {
  const size = Math.max(1, capacity);
  const pages = Math.max(1, Math.ceil(count / size));
  const index = Math.min(pages - 1, Math.max(0, requested));
  return { index, pages, start: index * size, end: Math.min(count, (index + 1) * size) };
}
