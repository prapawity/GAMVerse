import type { PlaceDesign } from "../designTypes.js";
import { SMALL_MEETING } from "./smallMeeting.js";

/** How many of a room a company of this size gets. The rooms that matter most come first and stand nearest to the square. */
export type PlaceNeed = { design: PlaceDesign; count(people: number): number };
export const PLACE_NEEDS: readonly PlaceNeed[] = [{ design: SMALL_MEETING, count: (people) => Math.ceil(people / 16) }];
