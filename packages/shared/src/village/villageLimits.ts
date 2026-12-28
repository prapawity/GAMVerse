import { artModelDef } from "../artLibrary/index.js";
import { MAP_LIMITS } from "../mapLimits.js";
import { roomPropDefinition, type RoomLayout, type RoomLayoutProp } from "../roomLayout.js";
import type { MapPen } from "./mapPen.js";
import { PLACE_NEEDS } from "./places/index.js";
import { MOST_GARDENS } from "./villageEdges.js";

/** Each team needs one zone per desk and one for its table, even before adding public rooms. */
export const villageTeamZonesFit = (teams: number, desks: number) => teams * (desks + 1) <= MAP_LIMITS.zones;
/** Reserve the public rooms and grounds before picking a seed. Large villages have
 * a square and a viewpoint. The campfire only appears on maps without southern rows. */
const PUBLIC_GROUNDS = MOST_GARDENS + 2;
export function newVillageZonesFit(teams: number, desks: number): boolean {
  const rooms = PLACE_NEEDS.reduce((sum, need) => sum + need.count(teams * desks), 0);
  return teams * (desks + 1) + rooms + PUBLIC_GROUNDS <= MAP_LIMITS.zones;
}
export const villagePartsFit = (layout: RoomLayout) =>
  (Object.keys(MAP_LIMITS) as (keyof typeof MAP_LIMITS)[]).every(field => (layout[field]?.length ?? 0) <= MAP_LIMITS[field]);

/** The server refuses a map that holds more than MAP_LIMITS. So much stays free for what people add to their office later. */
export const LEFT_FOR_PEOPLE = { props: 600, propsOfBigCompany: 100, floors: 20 } as const;
export const mostProps = (bigCompany: boolean) => MAP_LIMITS.props - (bigCompany ? LEFT_FOR_PEOPLE.propsOfBigCompany : LEFT_FOR_PEOPLE.props);

/** What makes a room what it is: seats, desks, everything that things stand on, and what divides it. */
const KEPT_CATEGORIES: ReadonlySet<string> = new Set(["desks", "seating", "dividers"]), LAPTOP = "laptop", COFFEE = "coffee-machine";
/** The largest things are the landmarks of rooms and houses; none of them goes while anything else is left. The coffee machine, the screen and wide pictures stay, too: people look for them. */
const LANDMARK_M2 = 2.6, WIDE_PICTURE_M = 2.2, LARGE_M2 = 0.8, WORTH = { landmark: 2, large: 0.75, standing: 0.4, wall: 0.4, small: 0 } as const, GOLDEN = 0.618034;

/** null for what always stays; else the higher, the later it goes. `n` counts objects of the same sort, so that they thin out evenly over the map. */
function worthOf(prop: RoomLayoutProp, count: Record<keyof typeof WORTH, number>): number | null {
  const def = artModelDef(prop.asset), entry = roomPropDefinition(prop.asset);
  if (!def || !entry || entry.interaction === "sit" || KEPT_CATEGORIES.has(def.category) || entry.placementClass === "surface" || def.model.startsWith(LAPTOP) || def.model.startsWith(COFFEE) || (def.wall !== undefined && entry.width >= WIDE_PICTURE_M)) return null;
  const sort = prop.elevation ? (def.wall === undefined ? "small" : "wall") : !entry.collision ? "small" : entry.width * entry.depth >= LANDMARK_M2 ? "landmark" : entry.width * entry.depth >= LARGE_M2 ? "large" : "standing";
  count[sort] += 1;
  return WORTH[sort] + ((count[sort] * GOLDEN) % 1);
}
const standsOn = (thing: RoomLayoutProp, base: RoomLayoutProp) => Boolean(thing.elevation) && Math.hypot(thing.x - base.x, thing.z - base.z) < Math.max(base.width, base.depth) / 2;

/** Takes decoration away, a little everywhere, until the map holds at most `most` objects. Only companies of about 500 people and more need it. */
export function thinDecoration(map: MapPen, most: number): void {
  const tooMany = map.props.length - most;
  if (tooMany <= 0) return;
  const count = { landmark: 0, large: 0, standing: 0, wall: 0, small: 0 }, rated = map.props.flatMap((prop) => { const worth = worthOf(prop, count); return worth === null ? [] : [{ prop, worth }]; }).sort((a, b) => a.worth - b.worth);
  const gone = new Set(rated.slice(0, tooMany).map(({ prop }) => prop)), bases = [...gone].filter((prop) => !prop.elevation);
  const left = map.props.filter((prop) => !gone.has(prop) && !(prop.elevation && artModelDef(prop.asset)?.wall === undefined && bases.some((base) => standsOn(prop, base))));
  // Objects are numbered in order, also those that come later.
  map.props.splice(0, map.props.length, ...left); map.props.forEach((prop, i) => { prop.id = `v${i + 1}`; });
}
/** Takes the smallest loose rugs away until the map holds at most `most` floors. */
export function thinRugs(map: MapPen, most: number): void {
  const tooMany = map.floors.length - most;
  if (tooMany <= 0) return;
  const gone = new Set(map.floors.filter(({ id, rise, steps, look }) => /-rug\d*$/.test(id) && rise === undefined && !steps && look !== "water").sort((a, b) => a.width * a.depth - b.width * b.depth).slice(0, tooMany));
  map.floors.splice(0, map.floors.length, ...map.floors.filter((floor) => !gone.has(floor)));
}
