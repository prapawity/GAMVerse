import type { LocalText } from "../artLibrary/index.js";
import type { RoomLayoutZoneKind } from "../roomLayout.js";
import type { WallLook } from "./mapPen.js";
import type { RoomLook, RoomPen } from "./roomPen.js";

/** Floor and walls of a house. The doors are set by the village. */
export type ShellLook = Omit<RoomLook, "doors" | "walls">;

/**
 * The house of one team. It has a row of desks along its north wall and one along its south wall, an aisle between them,
 * and at one end a corner for the whole team with the front door. Every design has its own colours and its own things,
 * so that people find their house without reading.
 */
export type HouseDesign = {
  id: string; name: LocalText; look: ShellLook;
  /** Colour of the team's areas on the overview map. */
  colour: string;
  /**
   * One person's place, 3 m wide and 3.1 m deep, with exactly one seat. In the north row the wall is at z = 0 and the
   * aisle at z = depth; in the south row the wall is at z = depth. `index` counts from 0, to vary the places.
   */
  nook(pen: RoomPen, place: { index: number; south: boolean }): void;
  /** The team's corner, 5.2 m wide and as deep as the house (5.7 or 8.8 m), with at least two seats. The front door is 2 m wide in the middle of its south side. */
  corner(pen: RoomPen, people: number): void;
  /** The garden between the house and the lane, 2.4 m deep. The way to the door is 2 m wide around `pathX`. */
  front(pen: RoomPen, pathX: number): void;
};

/** A room for everybody. It is 9 m deep; its width lies between `minWidth` and `maxWidth`. The door is 2 m wide around `doorX` in the south wall. */
export type PlaceDesign = {
  id: string; name: LocalText;
  /** `meeting` has its own voice room and needs seats; `place` is only a name on the map. */
  kind: Exclude<RoomLayoutZoneKind, "private">;
  /** Several looks, so that two rooms of a kind differ: the first room gets the first look, the next one the second, and so on. */
  looks: readonly ShellLook[]; colour: string; minWidth: number; maxWidth: number;
  /** `look` is the index of the look this room has. */
  draw(pen: RoomPen, room: { doorX: number; look: number }): void;
  front?(pen: RoomPen, pathX: number): void;
};

/** A piece of open ground, at least `minWidth` by `minDepth`: a square, a garden, a pond, a sports field. */
export type GroundsDesign = { id: string; name: LocalText; minWidth: number; minDepth: number; draw(pen: RoomPen): void; kind?: "meeting" | "place"; colour?: string };

export const WHITE_WALL: WallLook = ["plaster"];
