import type { RoomLayout } from "@gammyverse/shared";
import type { PlainKey, Say } from "../words/words";

/** The rooms that every space campus has, by the id that the map generator gives them, with the name it writes. */
const ROOMS: Readonly<Record<string, readonly [name: string, word: PlainKey]>> = {
  "shared-lobby": ["Lobby", "campus.lobby"], "shared-townhall": ["Town Hall", "campus.townHall"], "shared-cafeteria": ["Cafeteria", "campus.cafeteria"], "shared-lounge": ["Lounge", "campus.lounge"],
  "shared-restroom-west": ["Restroom", "campus.restroom"], "shared-restroom-east": ["Restroom", "campus.restroom"],
};
const MEETING_ID = /^meeting-(?:north|south)-\d+$/, MEETING_NAME = /^Meeting (\d+)$/;

function nameOf({ id, name }: RoomLayout["zones"][number], say: Say): string {
  const room = ROOMS[id], number = MEETING_ID.test(id) ? MEETING_NAME.exec(name)?.[1] : undefined;
  if (number) return say("campus.meeting", { number });
  return room?.[0] === name ? say(room[1]) : name;
}

/**
 * A space campus with the names of its rooms in the language of the person who looks. They are stored in English, because the generator and
 * the move to a village know the rooms by these names; so only what is shown changes, and offices that exist already are right too.
 */
export const withCampusNames = (layout: RoomLayout, say: Say): RoomLayout => ({ ...layout, zones: layout.zones.map((zone) => ({ ...zone, name: nameOf(zone, say) })) });
