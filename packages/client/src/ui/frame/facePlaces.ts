import type { TalkPerson } from "./frameState";

/** How many faces fit, and who gets a place when not everybody does. Pure; Faces.tsx measures and draws. */
export interface FaceGrid { readonly columns: number; readonly places: number }

const GAP_PX = 8, MORE_BUTTON_REM = 3.4, SMALLEST_FACE_REM = { slim: 6.8, wide: 7.6 }, ONE_COLUMN_MOST = 3;

/** people: with me. A row of the button "2 more" is kept free when not everybody fits. */
export function faceGrid(heightPx: number, remPx: number, look: "slim" | "wide", people: number): FaceGrid {
  const columns = look === "slim" || people <= ONE_COLUMN_MOST ? 1 : 2, smallest = SMALLEST_FACE_REM[look] * remPx;
  const rows = (room: number) => Math.max(1, Math.floor((room + GAP_PX) / (smallest + GAP_PX)));
  const all = rows(heightPx) * columns;
  return { columns, places: people <= all ? people : Math.max(1, rows(heightPx - MORE_BUTTON_REM * remPx - GAP_PX) * columns) };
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
