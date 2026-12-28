import type { LocalText } from "../artLibrary/index.js";
import type { RoomLayoutZoneKind } from "../roomLayout.js";
import type { WallLook } from "./mapPen.js";
import type { RoomLook, RoomPen } from "./roomPen.js";

/** Floor and walls of a house. The doors are set by the village. */
export type ShellLook = Omit<RoomLook, "doors" | "walls">;

/**
 * The floor plan of a team house. All of them grow with the people; a very small team gets a simpler house.
 * - row: two rows of desks, the team's corner at one end. Its north side is a bay that stands out behind the house.
 * - middle: the corner lies in the middle, desks on both sides of it. It has a bay as well.
 * - step: the corner reaches 2 m farther to the south, beside it lies a deck.
 * - court: two wings around an open court in front of the corner.
 * - islands: desks stand face to face in the middle, people walk around them along the walls.
 */
export type HouseForm = "row" | "middle" | "step" | "court" | "islands";
/** One look of a house: its floor plan, floor, walls, the colour on the overview map and the colour of its carpets. */
export type HouseLook = { form: HouseForm; shell: ShellLook; colour: string; carpet: string };
/** What all parts of a house know. `look` is the index of its look: a second look also gets a second landmark. */
export type HouseInfo = { people: number; look: number; style: HouseLook };

/**
 * One person's place, 3 m wide and 3.1 m deep (2.45 m in an island), with exactly one seat. The desk stands on its `side`:
 * north, its sitter turns the back to us; south, we see the face. Behind the desk is a wall, or in an `island` the desk of a colleague;
 * then `island` tells on which side the next desk of the island stands, and nothing may be higher than about 1.1 m.
 * On a `passage` people walk past the free side of the desk to the other half of the house: only flat things lie there.
 * `index` counts the places of the house from 0, `person` tells whose portrait is drawn here (it starts elsewhere in a second house of the design).
 */
export type HousePlace = { index: number; person: number; side: "north" | "south"; island: "west" | "east" | null; passage: boolean };
/** The team's corner, 5.2 m wide, with at least two seats. `deep` corners are 8.8 m deep or more, others 5.7 to 7.1 m. The front door is 2 m wide in the middle of the south side. A bay makes it `bay` metres deeper in the north: the landmark stands there, and everything in the south moves down by as much. On the `open` sides people walk through between z = 3.1 + bay and 5.7 + bay. A corner with a `deck` has a second door at the south end of its west wall: 1.2 m before the last 2.7 m of that wall stay free. */
export type HouseCorner = { deep: boolean; bay: number; open: readonly ("west" | "east")[]; deck: boolean };
/**
 * Ground inside between the places. aisle: the way between two rows. strip: the way along the wall beside the islands. spare: a place that nobody needs.
 * On the sides of `walls` a wall stands, for shelves and pictures. A way of 1.2 m stays free, and 0.9 m at both ends, where a door may be.
 */
export type HouseMiddle = { kind: "aisle" | "strip" | "spare"; walls: readonly ("north" | "south")[]; housePeople?: number };
/** Ground outside that belongs to the form. court: 4.8 x 3.1 m between the wings, with the way 2 m wide in its middle. deck: boards, 2.2 m deep, beside the corner, whose side door opens onto its east end. */
export type HouseYard = { kind: "court" | "deck" };
/** The garden between the house and the lane, 2.4 m deep: two beds, each from x to x. The way lies between them. The east bed may be missing. */
export type HouseFront = { west: Bed; east: Bed | null };
export type Bed = readonly [from: number, to: number];
/** The way to the front door, 2.5 m wide, from the house (z = 0) to the lane. `doorZ` is the front door: 0, or behind the court. */
export type HouseEntrance = { doorZ: number };

/** The house of one team. Every design has its own colours and its own things, so that people find their house without reading. */
export type HouseDesign = {
  id: string; name: LocalText;
  /** The first house of this design gets the first look, the next one the second, and so on. */
  looks: readonly HouseLook[];
  place(pen: RoomPen, place: HousePlace, house: HouseInfo): void;
  corner(pen: RoomPen, corner: HouseCorner, house: HouseInfo): void;
  middle(pen: RoomPen, middle: HouseMiddle, house: HouseInfo): void;
  yard(pen: RoomPen, yard: HouseYard, house: HouseInfo): void;
  front(pen: RoomPen, front: HouseFront, house: HouseInfo): void;
  /** A gate, an awning or a porch over the way, with lamps: people see from far where the door is. */
  entrance(pen: RoomPen, entrance: HouseEntrance, house: HouseInfo): void;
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
