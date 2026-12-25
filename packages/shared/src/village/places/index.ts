import type { PlaceDesign } from "../designTypes.js";
import { CAFE } from "./cafe.js";
import { GAMES } from "./games.js";
import { HALL } from "./hall.js";
import { LIBRARY } from "./library.js";
import { LOUNGE } from "./lounge.js";
import { MEETING_LARGE } from "./meetingLarge.js";
import { MUSIC } from "./music.js";
import { POST } from "./post.js";
import { RESTROOM } from "./restroom.js";
import { SMALL_MEETING } from "./smallMeeting.js";
import { TALK_ROOM } from "./talkRoom.js";

/** One room for each full `per` people, but none for fewer than `from`. */
const each = (per: number, from = 1) => (people: number) => people < from ? 0 : Math.max(1, Math.round(people / per));

/** How many of a room a company of this size gets. The rooms that matter most come first and stand nearest to the square. */
export type PlaceNeed = { design: PlaceDesign; count(people: number): number };
export const PLACE_NEEDS: readonly PlaceNeed[] = [
  { design: CAFE, count: each(120) },
  { design: HALL, count: each(140, 40) },
  { design: RESTROOM, count: each(80) },
  { design: SMALL_MEETING, count: each(40) },
  { design: TALK_ROOM, count: each(50, 8) },
  { design: MEETING_LARGE, count: each(80, 16) },
  { design: LOUNGE, count: each(140, 10) },
  { design: GAMES, count: each(150, 20) },
  { design: LIBRARY, count: each(150, 24) },
  { design: POST, count: each(160, 30) },
  { design: MUSIC, count: each(180, 50) },
];
