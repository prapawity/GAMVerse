import { roomPropDefinition, type RoomLayout, type RoomLayoutProp } from "@gammyverse/shared";
import { quarterTurn } from "./artSprites";

// What hangs on a wall. One sees only the side of a wall that looks south, so the things on it are drawn from their front,
// and those on the other side of a wall or on a side wall are out of sight.

/** A thing hangs on a wall whose middle is at most this far away. Older maps hang things half a metre in front of it. */
const HANGS_WITHIN_M = 0.8;
/** Closer to the middle of a wall than this one cannot tell on which side a thing hangs. */
const IN_THE_WALL_M = 0.02;
/** Older things without a model of their own and the painted thing of the same kind that the map shows instead. */
const PAINTED_INSTEAD: Readonly<Record<string, string>> = { "office-wall-picture": "gv-picture-mountains-white", "office-wall-shelf": "gv-wall-shelf-books-oak" };

/** `shown` is how the map draws it. */
export type WallThing = { inSight: boolean; shown: RoomLayoutProp };

function inSight(prop: RoomLayoutProp, walls: RoomLayout["walls"]): boolean {
  const quarter = quarterTurn(prop.rotation);
  if (quarter % 2) return false;
  let southM: number | undefined;
  for (const wall of walls) {
    const offM = prop.z - wall.z;
    if (wall.axis === "horizontal" && Math.abs(offM) <= HANGS_WITHIN_M && Math.abs(prop.x - wall.x) <= wall.length / 2 && (southM === undefined || Math.abs(offM) < Math.abs(southM))) southM = offM;
  }
  // The generators do not agree on which way a thing on a wall is turned, so the turn counts only where the wall does not tell.
  return southM === undefined || Math.abs(southM) < IN_THE_WALL_M ? quarter === 0 : southM > 0;
}

const thingsByLayout = new WeakMap<object, ReadonlyMap<string, WallThing>>();
/** Everything that hangs on a wall of this map, by its id. */
export function wallThings(layout: Pick<RoomLayout, "props" | "walls">): ReadonlyMap<string, WallThing> {
  let things = thingsByLayout.get(layout);
  if (!things) thingsByLayout.set(layout, (things = new Map(layout.props.flatMap((prop): [string, WallThing][] => {
    if (!roomPropDefinition(prop.asset)?.wallMounted) return [];
    const seen = inSight(prop, layout.walls), asset = PAINTED_INSTEAD[prop.asset] ?? prop.asset, rotation = seen ? 0 : prop.rotation;
    return [[prop.id, { inSight: seen, shown: asset === prop.asset && rotation === prop.rotation ? prop : { ...prop, asset, rotation } }]];
  }))));
  return things;
}
