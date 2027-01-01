import { isCreatureMount, createRoomPropSupportIndex, MAX_FLOOR_RISE_M, roomPropDefinition, type RoomLayout, type RoomLayoutProp } from "@gammyverse/shared";
import { boxModelFor } from "../../assets/boxModels/modelGrids";
import { isCivicForestThicket } from "../civicForestPlan";
import { artMoves, artReach, drawArt, drawSeatFront, type ArtReach } from "./artSprites";
import { activitySpriteParts } from "./map2dActivityParts";
import { DEEP_OBSTACLE_MIN_DEPTH_M, type DeepObstacle } from "./map2dActorDepth";
import type { Map2dSceneActor } from "./map2dDynamicLayer";
import { behindHills } from "./map2dHills";
import { drawPropLight, lightReach, throwsLight } from "./map2dLights";
import { MAP2D_VERTICAL_LIFT_RATIO, worldToScreen, type Map2dProjection } from "./map2dProjection";
import { drawMap2dProp, drawMap2dPropGround } from "./map2dPropDrawing";
import { isFlatGroundProp, isWalkOnPlatform, map2dHalfDepthM } from "./map2dPropLayering";
import { map2dWallDrawItems, type DoorProgress, type Map2dActorPoint } from "./map2dWallDrawing";
import { wallThings } from "./map2dWallThings";
import { wallVisible } from "./map2dWallVisibility";

/** Walk-on platforms draw after rugs (negative infinity) and before everything standing. */
const PLATFORM_DEPTH = -1e9;
const ACTIVITY_EQUIPMENT_END_INSET_M = 2;
const ACTIVITY_EQUIPMENT_HALF_DEPTH_M = 1.5;
const BASKETBALL_EQUIPMENT_HALF_WIDTH_M = 1.2;
const BADMINTON_NET_HALF_DEPTH_M = 0.12;
/** Ground shadows draw after rugs and before platforms. */
const GROUND_SHADOW_DEPTH = -2e9;
/** Lamp and window light falls over the shadows. */
const GROUND_LIGHT_DEPTH = -1.5e9;
/** Extra room (metres) around the screen before a prop counts as off screen; covers tall sprites rising above their footprint. */
const MAP2D_OFFSCREEN_MARGIN_M = 6;
/** While decorating, things on the near and side walls are seen through the wall, so that one can take hold of them. */
const THROUGH_WALL_ALPHA = 0.5;
/** What pictures are rounded to the pixels of the screen, and the badge of a thing that can be opened. */
const ROUNDING_PX = 2, BADGE_PX = 26;
/** Things without a picture of their own are drawn as shapes, at least and at most this large. */
const SHAPE_PX = 80, SHAPE_REACH_M = 2.5;
/** Walls stand on the highest ground beside them. */
const WALL_REACH = MAX_FLOOR_RISE_M * MAP2D_VERTICAL_LIFT_RATIO + 0.25;

/** Where something is seen, in metres of the flat map: whatever is lifted by a metre is seen `MAP2D_VERTICAL_LIFT_RATIO` further north. */
export type SeenBox = { left: number; top: number; right: number; bottom: number };
export const touches = (a: SeenBox, b: SeenBox): boolean => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
export type SceneItem = {
  depth: number; elevation: number; order: number;
  /** Decides between things that are equal in everything else. */
  turn: number;
  /** Asked only when all pictures are painted. */
  seen(): SeenBox;
  draw(ctx: CanvasRenderingContext2D, p: Map2dProjection, people: readonly Map2dActorPoint[], doors: DoorProgress): void;
  propId?: string;
  doorId?: string;
  /** Where a door leaf stands when the doors are open this far. */
  depthNow?(doors: DoorProgress): number;
  /** Whether it is drawn faintly because of these people. */
  fades?(people: readonly Map2dActorPoint[]): boolean;
  /** Whether it glows, blinks or steams. */
  moves?(): boolean;
};
export type SceneItems = { items: SceneItem[]; deepObstacles: DeepObstacle[] };
export const inDrawingOrder = (a: SceneItem, b: SceneItem): number => a.depth - b.depth || a.elevation - b.elevation || a.order - b.order || a.turn - b.turn;

const supportIndexByProps = new WeakMap<readonly RoomLayoutProp[], ReturnType<typeof createRoomPropSupportIndex>>();
function cachedSupportIndex(props: readonly RoomLayoutProp[]): ReturnType<typeof createRoomPropSupportIndex> {
  let index = supportIndexByProps.get(props);
  if (!index) supportIndexByProps.set(props, (index = createRoomPropSupportIndex(props)));
  return index;
}

/** The place around a point on the map that a picture with this reach covers. */
export function seenAround(p: Map2dProjection, { x, z }: { x: number; z: number }, elevationM: number, reach: ArtReach, extraPx = 0): SeenBox {
  const north = z - (elevationM + (p.heightAt?.(x, z) ?? 0)) * MAP2D_VERTICAL_LIFT_RATIO, extra = (ROUNDING_PX + extraPx) / p.pxPerM;
  return { left: x - reach.left - extra, right: x + reach.right + extra, top: north - reach.up - extra, bottom: north + reach.down + extra };
}

function shapeReach(prop: RoomLayoutProp, heightM: number): ArtReach {
  const half = Math.hypot(prop.width, prop.depth) / 2 + SHAPE_REACH_M;
  return { left: half, right: half, up: half + Math.max(heightM, 0) + (prop.elevation ?? 0), down: half };
}

export type SceneOptions = { editProps?: boolean; /** Things that nobody sees, because the room they are in has its roof on. */ hidden?(prop: RoomLayoutProp): boolean; seated?: ReadonlyMap<string, Map2dSceneActor>; /** Only these things, without the walls. */ only?: boolean };

/** The walls, doors and things that stand on the part of the map which `p` shows, in the order in which they were found. */
export function sceneItems(p: Map2dProjection, props: readonly RoomLayoutProp[], layout: RoomLayout | null, doors: DoorProgress, { editProps, hidden, seated, only }: SceneOptions = {}, firstTurn = 0): SceneItems {
  const items: SceneItem[] = [], deepObstacles: DeepObstacle[] = [], behind = behindHills(p, layout?.floors);
  const screen = seenRect(p, { leftPx: 0, topPx: 0, widthPx: p.widthPx, heightPx: p.heightPx });
  let turn = firstTurn;
  const add = (item: Omit<SceneItem, "turn">) => items.push({ ...item, turn: (turn += 1) });
  for (const wall of layout && !only ? map2dWallDrawItems(layout, p.heightAt) : []) {
    if (!wallVisible(wall.visualBounds, p)) continue;
    if (wall.bounds && wall.bounds.near - wall.bounds.far > DEEP_OBSTACLE_MIN_DEPTH_M) deepObstacles.push(wall.bounds);
    const { left, right, far, near } = wall.visualBounds;
    add({ depth: wall.depth(doors), elevation: 0, order: 0, doorId: wall.doorId, depthNow: wall.doorId ? wall.depth : undefined, fades: wall.fades,
      seen: () => ({ left: left - WALL_REACH, right: right + WALL_REACH, top: far - WALL_REACH, bottom: near + WALL_REACH }),
      draw: behind(wall.stands, wall.stands)((ctx, to, people: readonly Map2dActorPoint[], progress: DoorProgress) => wall.draw(ctx, to, people, progress)) });
  }
  const supportIndex = props.some(prop => (prop.elevation ?? 0) > 0) ? cachedSupportIndex(layout?.props ?? props) : null;
  const hung = layout ? wallThings(layout) : undefined;
  for (const prop of props) {
    if (hidden?.(prop)) continue;
    // The 2D map draws every prop on screen, however far from the player (no render distance); only
    // props wholly off screen are skipped, which costs nothing to see.
    const center = worldToScreen(p, prop), marginPx = (Math.max(prop.width, prop.depth) + MAP2D_OFFSCREEN_MARGIN_M) * p.pxPerM;
    if (center.x < -marginPx || center.x > p.widthPx + marginPx || center.y < -marginPx || center.y > p.heightPx + marginPx) continue;
    const cosine = Math.abs(Math.cos(prop.rotation)), sine = Math.abs(Math.sin(prop.rotation));
    const halfWidthM = (cosine * prop.width + sine * prop.depth) / 2, halfDepthM = (sine * prop.width + cosine * prop.depth) / 2;
    const definition = roomPropDefinition(prop.asset), elevation = prop.elevation ?? 0, thicket = isCivicForestThicket(prop);
    const heightM = thicket ? 3.5 : definition?.height ?? 0;
    // Rugs and floor tiles lie under everything standing on them, whatever their centre.
    const flat = !thicket && isFlatGroundProp(definition, prop.elevation), platform = isWalkOnPlatform(definition);
    const onWall = hung?.get(prop.id), shown = onWall?.shown ?? prop, model = Boolean(boxModelFor(prop.asset)) && !thicket;
    let box: SeenBox | undefined;
    const seen = () => box ??= seenAround(p, shown, shown.elevation ?? 0, (model && artReach(shown.asset, shown.rotation, flat)) || shapeReach(shown, heightM), model ? (prop.interaction ? BADGE_PX : 0) : SHAPE_PX);
    const lit = throwsLight(prop) ? seenAround(p, prop, 0, lightReach(prop.asset)!) : undefined;
    if (!touches(seen(), screen) && !(lit && touches(lit, screen))) continue;
    const covered = behind({ x: prop.x, z: prop.z, halfWidthM, halfDepthM }, prop);
    const activityParts = activitySpriteParts(prop.asset);
    if (activityParts.length) {
      for (const activityPart of activityParts) {
        const surface = activityPart === "surface";
        const end = activityPart === "first-end" ? -1 : 1;
        const equipmentHalfWidthM = prop.asset === "activity-basketball" ? BASKETBALL_EQUIPMENT_HALF_WIDTH_M : prop.width / 2;
        const equipmentDepth = prop.z + (activityPart === "net" ? 0 : end * (prop.depth / 2 - ACTIVITY_EQUIPMENT_END_INSET_M)) * Math.cos(prop.rotation)
            + cosine * (activityPart === "net" ? BADMINTON_NET_HALF_DEPTH_M : ACTIVITY_EQUIPMENT_HALF_DEPTH_M) + sine * equipmentHalfWidthM;
        add({ depth: surface ? PLATFORM_DEPTH : equipmentDepth, elevation, order: 1, propId: prop.id, seen,
          draw: covered((ctx, to) => {
            const place = worldToScreen(to, prop, elevation);
            drawArt(ctx, prop.asset, { rotationRad: prop.rotation, x: place.x, y: place.y, pxPerM: to.pxPerM, dpr: to.dpr, flat: surface, part: "body", activityPart });
          }) });
      }
      continue;
    }
    if (!flat && !platform && !prop.elevation && halfDepthM * 2 > DEEP_OBSTACLE_MIN_DEPTH_M)
      deepObstacles.push({ left: prop.x - halfWidthM, right: prop.x + halfWidthM, far: prop.z - halfDepthM, near: prop.z + halfDepthM });
    const support = elevation > 0 ? supportIndex?.find(prop.asset, prop.x, prop.z, prop.rotation, prop.id) ?? null : null;
    // Standing props sort by their near (south) edge, as Gather y-sorts by an object's base, so a person
    // standing just in front of a desk draws over it and one behind it is hidden by it.
    const nearEdgeZ = support ? support.prop.z + map2dHalfDepthM(support.prop) : prop.z + halfDepthM;
    // A seat in use draws just behind the person on it; its front parts are drawn again just in front (F3).
    const sitter = seated?.get(prop.id);
    if (sitter && model && !isCreatureMount(prop.asset)) {
      const anchor = { z: sitter.z - prop.z, y: (sitter.elevation ?? 0) - elevation };
      add({ depth: sitter.z, elevation: (sitter.elevation ?? 0) + 1e-3, order: 3, propId: prop.id, seen,
        draw: covered((ctx, to) => { const place = worldToScreen(to, prop, elevation); drawSeatFront(ctx, prop.asset, anchor, { rotationRad: prop.rotation, x: place.x, y: place.y, pxPerM: to.pxPerM, dpr: to.dpr }); }) });
    }
    // Shadows and light pools of standing props lie on the ground layer, under every person (G3).
    if (!flat && !elevation && boxModelFor(prop.asset)) add({ depth: GROUND_SHADOW_DEPTH, elevation: 0, order: 0, propId: prop.id, seen, draw: covered((ctx, to) => drawMap2dPropGround(ctx, to, prop)) });
    if (lit) add({ depth: GROUND_LIGHT_DEPTH, elevation: 0, order: 0, propId: prop.id, seen: () => lit, draw: covered((ctx, to) => drawPropLight(ctx, to, prop)) });
    if (onWall && !onWall.inSight && !editProps) continue;
    add({ depth: flat ? Number.NEGATIVE_INFINITY : onWall?.inSight ? prop.z : platform ? PLATFORM_DEPTH : sitter ? sitter.z - 1e-3 : nearEdgeZ, elevation, order: 1, propId: prop.id, seen,
      moves: () => model && artMoves(shown.asset, shown.rotation, flat),
      draw: covered((ctx, to) => {
        const faint = onWall && !onWall.inSight;
        if (faint) { ctx.save(); ctx.globalAlpha = THROUGH_WALL_ALPHA; }
        drawMap2dProp(ctx, to, shown);
        if (faint) ctx.restore();
      }) });
  }
  return { items, deepObstacles };
}

const PERSON_HALF_WIDTH_M = 0.4;
/** Around people: arms, things in their hands, a dance. Around riders and uploaded models: all of the frame. */
const PERSON_REACH: ArtReach = { left: 1.5, right: 1.5, up: 2.8, down: 1 }, LARGE_REACH: ArtReach = { left: 3, right: 3, up: 4.5, down: 2 };
/** Everything about people and pets as items; `depthOf` decides who stands beside something deep. */
export function actorItems(p: Map2dProjection, actors: readonly Map2dSceneActor[], depthOf: (actor: Map2dSceneActor) => number, layout: RoomLayout | null, firstTurn: number): SceneItem[] {
  const behind = behindHills(p, layout?.floors);
  return actors.map((actor, i) => ({ depth: actor.seatPropId ? actor.z : depthOf(actor), elevation: actor.elevation ?? 0, order: 2, turn: firstTurn + i,
    seen: () => seenAround(p, actor, actor.elevation ?? 0, actor.large ? LARGE_REACH : PERSON_REACH),
    draw: behind({ x: actor.x, z: actor.z, halfWidthM: PERSON_HALF_WIDTH_M, halfDepthM: 0 })((ctx, to) => actor.draw(ctx, to)) }));
}
/** The place of a sign, which has a size in pixels, on the flat map. */
export function seenRect(p: Map2dProjection, { leftPx, topPx, widthPx, heightPx }: { leftPx: number; topPx: number; widthPx: number; heightPx: number }): SeenBox {
  const x = (px: number) => p.center.x + (px - p.widthPx / 2) / p.pxPerM, z = (px: number) => p.center.z + (px - p.heightPx / 2) / p.pxPerM;
  return { left: x(leftPx - 1), top: z(topPx - 1), right: x(leftPx + widthPx + 1), bottom: z(topPx + heightPx + 1) };
}
