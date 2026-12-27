import { foundParts } from "../kit/found";
import type { Place } from "./frameState";
export type PlaceFilter = "all" | "team" | "meeting";

/** Number searches address a single numbered team. Names retain the existing bilingual partial search. */
export function found(places: readonly Place[], typed: string, kind: PlaceFilter = "all"): readonly Place[] {
  const query = typed.trim(), number = /^\d{1,2}$/.test(query) ? Number(query) : null;
  if (!query && kind === "all") return places;
  const numberedTeam = number !== null && places.some(place => place.teamNumber === number);
  return places.filter(place => (kind === "all" || place.kind === kind) && (!query ||
    (numberedTeam ? place.teamNumber === number : foundParts(place.name, query).some(part => part.found))));
}
