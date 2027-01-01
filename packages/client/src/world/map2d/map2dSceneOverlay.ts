import type { RoomLayout, RoomLayoutProp } from "@gammyverse/shared";
import { doorRoom, roomOccupied } from "../doorOccupancy";
import { coveredZones, frostedZones, isInsideZone, MAP2D_ZONE_ROOFS_ENABLED } from "../zoneVisibility";
import { actorSortDepth } from "./map2dActorDepth";
import { map2dDoorProgress, pruneMap2dDoorAnimations } from "./map2dDoorAnimation";
import type { Map2dSceneActor } from "./map2dDynamicLayer";
import { drawMap2dFrostedZones, map2dFrostRect } from "./map2dFrostedZones";
import { behindHills } from "./map2dHills";
import type { Map2dProjection } from "./map2dProjection";
import { pruneMap2dPropLod } from "./map2dPropLod";
import { drawMap2dRoomSign, type Map2dRoomSign } from "./map2dRoomLabels";
import type { Map2dSceneCache } from "./map2dSceneCache";
import { actorItems, inDrawingOrder, sceneItems, seenRect, type SceneItem } from "./map2dSceneItems";
import { drawVillageSign, type VillageSign } from "./map2dVillageSigns";
import { map2dWallsById, type Map2dActorPoint } from "./map2dWallDrawing";

type Map2dZoneVisibility = { editing: boolean; editProps: boolean; currentPrivateZoneId?: string | null; lockedZoneIds?: readonly string[] };
/** The picture of everything that stands still. `still` and `moving` are the things of the map, vehicles on the way apart. */
export type SceneStore = { atmosphere?: (hidden: (p:{x:number;z:number})=>boolean)=>void; cache: Map2dSceneCache; still: readonly RoomLayoutProp[]; moving: readonly RoomLayoutProp[]; /** The zoom has not come to rest: a soft picture will do. */ zooming?: boolean };
/** Turns of what comes after walls and things. */
const VEHICLES_TURN = 1e6, SEATS_TURN = 2e6, ACTORS_TURN = 3e6, SIGNS_TURN = 4e6;

let prunedFor: readonly RoomLayoutProp[] | undefined;
function pruneProps(props: readonly RoomLayoutProp[]): void {
  if (props === prunedFor) return;
  prunedFor = props;
  pruneMap2dPropLod(new Set(props.map(({ id }) => id)));
}

/** How far each door is open, and which ones move. */
function openDoors(layout: RoomLayout | null, everybody: readonly Map2dActorPoint[], nowMs: number) {
  const doors = layout?.doors ?? [], progress = new Map<string, number>(), moving = new Set<string>();
  pruneMap2dDoorAnimations(new Set(doors.map(door => door.id)));
  for (const door of doors) {
    const wall = map2dWallsById(layout!).get(door.wallId);
    if (!wall || door.kind === "opening") continue;
    const now = map2dDoorProgress(door.id,
      wall.x + (wall.axis === "horizontal" ? door.offset : 0),
      wall.z + (wall.axis === "vertical" ? door.offset : 0), everybody, nowMs, roomOccupied(doorRoom(door.id, layout!.zones), everybody));
    progress.set(door.id, now.progress);
    if (now.animating) moving.add(door.id);
  }
  return { progress, moving };
}

function signItems(p: Map2dProjection, layout: RoomLayout | null, signs: readonly Map2dRoomSign[], villageSigns: readonly VillageSign[]): SceneItem[] {
  const behind = behindHills(p, layout?.floors), common = (sign: Map2dRoomSign | VillageSign, i: number) => ({ depth: sign.depth, elevation: 0, order: 4, turn: SIGNS_TURN + i, seen: () => seenRect(p, sign) });
  return [
    ...signs.map((sign, i): SceneItem => ({ ...common(sign, i), draw: behind(sign.stands)((ctx, _to, people: readonly Map2dActorPoint[]) => drawMap2dRoomSign(ctx, sign, people)) })),
    ...villageSigns.map((sign, i): SceneItem => ({ ...common(sign, signs.length + i), draw: (ctx, to, people) => drawVillageSign(ctx, to, sign, people) })),
  ];
}

/** Draw wall segments and props in world depth order so foreground walls occlude furniture. `everybody` also counts people outside of the screen, who open doors and fill rooms. */
export function drawMap2dSceneOverlay(
  ctx: CanvasRenderingContext2D,
  projection: Map2dProjection,
  props: readonly RoomLayoutProp[],
  layout: RoomLayout | null,
  actors: readonly Map2dSceneActor[],
  everybody: readonly Map2dActorPoint[],
  nowMs: number,
  zoneVisibility: Map2dZoneVisibility = { editing: false, editProps: false },
  signs: readonly Map2dRoomSign[] = [],
  villageSigns: readonly VillageSign[] = [],
  store?: SceneStore,
): boolean {
  pruneProps(store?.still ?? props);
  const localActor = everybody.find(person => person.local), zones = layout?.zones ?? [];
  // Every room's props stay visible, in play and in the editors (Gather-style); no room is isolated.
  const covered = coveredZones(zones, localActor, zoneVisibility.editing, MAP2D_ZONE_ROOFS_ENABLED);
  const doors = openDoors(layout, everybody, nowMs), signsHere = signItems(projection, layout, signs, villageSigns);
  const seated = new Map(actors.filter((actor) => actor.seatPropId).map((actor) => [actor.seatPropId!, actor]));

  const usable = store && !zoneVisibility.editing && !zoneVisibility.editProps && !covered.length && store.cache.prepare(projection, { props: store.still, layout, doors: doors.progress, movingDoors: doors.moving }, store.zooming);
  const drawn = usable && store.cache.draw(ctx, projection, (deepObstacles) => {
    const vehicles = sceneItems(projection, store.moving, layout, doors.progress, { seated, only: true }, VEHICLES_TURN);
    const seats = sceneItems(projection, seated.size ? store.still.filter(({ id }) => seated.has(id)) : [], layout, doors.progress, { seated, only: true }, SEATS_TURN);
    const deep = [...deepObstacles, ...vehicles.deepObstacles];
    return { instead: new Set(seated.keys()), people: everybody, items: [...vehicles.items, ...seats.items, ...actorItems(projection, actors, (actor) => actorSortDepth(actor, deep), layout, ACTORS_TURN), ...signsHere] };
  }, doors.progress, doors.moving);
  if (!drawn) {
    const { items, deepObstacles } = sceneItems(projection, props, layout, doors.progress, { editProps: zoneVisibility.editProps, seated, hidden: covered.length ? (prop) => covered.some(zone => isInsideZone(prop, zone)) : undefined });
    items.push(...actorItems(projection, actors, (actor) => actorSortDepth(actor, deepObstacles), layout, ACTORS_TURN), ...signsHere);
    for (const item of items.sort(inDrawingOrder)) item.draw(ctx, projection, everybody, doors.progress);
    store?.cache.drawnWithout();
  }
  const frosted = frostedZones(zones, localActor, zoneVisibility.lockedZoneIds ?? [], zoneVisibility.editing);
  store?.atmosphere?.(p => covered.some(zone=>isInsideZone(p,zone)) || frosted.some(zone=>isInsideZone(p,zone)));
  drawMap2dFrostedZones(ctx, projection, frosted);
  // One can read the name of a locked room through its frosted glass.
  const frost = frosted.flatMap((zone) => map2dFrostRect(projection, zone) ?? []);
  for (const sign of signs) if (frost.some(({ x, y, width, height }) => sign.leftPx < x + width && sign.leftPx + sign.widthPx > x && sign.topPx < y + height && sign.topPx + sign.heightPx > y)) drawMap2dRoomSign(ctx, sign, everybody);
  return doors.moving.size > 0;
}
