import { wallVisible } from "./map2dWallVisibility";
import { isCivicForestThicket } from "../civicForestPlan";
import { boxModelFor } from "../../assets/boxModels/modelGrids";
import { drawSeatFront } from "./artSprites";
import { drawMap2dPropGround } from "./map2dPropDrawing";
import { drawPropLight, throwsLight } from "./map2dLights";
import { isFlatGroundProp, isWalkOnPlatform, map2dHalfDepthM } from "./map2dPropLayering";
import { actorSortDepth, DEEP_OBSTACLE_MIN_DEPTH_M, type DeepObstacle } from "./map2dActorDepth";
/** Walk-on platforms draw after rugs (negative infinity) and before everything standing. */
const PLATFORM_DEPTH = -1e9;
/** Ground shadows draw after rugs and before platforms. */
const GROUND_SHADOW_DEPTH = -2e9;
/** Lamp and window light falls over the shadows. */
const GROUND_LIGHT_DEPTH = -1.5e9;
import { behindHills } from "./map2dHills";
import { doorRoom, roomOccupied } from "../doorOccupancy";
import { createRoomPropSupportIndex, roomPropDefinition, type RoomLayout, type RoomLayoutProp } from "@gammyverse/shared";
import { drawMap2dProp } from "./map2dPropDrawing";
import { MAP2D_VERTICAL_LIFT_RATIO, worldToScreen, type Map2dProjection } from "./map2dProjection";
import { map2dWallDrawItems, map2dWallsById, type Map2dActorPoint } from "./map2dWallDrawing";
import { pruneMap2dPropLod } from "./map2dPropLod";
import { map2dDoorProgress, pruneMap2dDoorAnimations } from "./map2dDoorAnimation";
import type { Map2dSceneActor } from "./map2dDynamicLayer";
import { coveredZones, frostedZones, isInsideZone, MAP2D_ZONE_ROOFS_ENABLED } from "../zoneVisibility";
import { drawMap2dFrostedZones, map2dFrostRect } from "./map2dFrostedZones";
import { drawMap2dRoomSign, type Map2dRoomSign } from "./map2dRoomLabels";
import { wallThings } from "./map2dWallThings";
import { drawVillageSign, type VillageSign } from "./map2dVillageSigns";

/** Extra room (metres) around the screen before a prop counts as off screen; covers tall sprites rising above their footprint. */
const MAP2D_OFFSCREEN_MARGIN_M = 6;
const supportIndexByProps = new WeakMap<readonly RoomLayoutProp[], ReturnType<typeof createRoomPropSupportIndex>>();

function cachedSupportIndex(props: readonly RoomLayoutProp[]): ReturnType<typeof createRoomPropSupportIndex> {
  const cached = supportIndexByProps.get(props);
  if (cached) return cached;
  const index = createRoomPropSupportIndex(props);
  supportIndexByProps.set(props, index);
  return index;
}

const PERSON_HALF_WIDTH_M = 0.4;
/** While decorating, things on the near and side walls are seen through the wall, so that one can take hold of them. */
const THROUGH_WALL_ALPHA = 0.5;

type DrawItem = { depth: number; elevation: number; order: number; draw(actors: readonly Map2dActorPoint[]): void };
type Map2dZoneVisibility = { editing: boolean; editProps: boolean; currentPrivateZoneId?: string | null; lockedZoneIds?: readonly string[] };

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
): boolean {
  const currentPropIds = new Set(props.map(prop => prop.id));
  pruneMap2dPropLod(currentPropIds);
  const items: DrawItem[] = [], behind = behindHills(ctx, projection, layout?.floors);
  const seated = new Map(actors.filter((actor) => actor.seatPropId).map((actor) => [actor.seatPropId!, actor]));
  const localActor = everybody.find(person => person.local);
  const zones = layout?.zones ?? [];
  const covered = coveredZones(zones, localActor, zoneVisibility.editing, MAP2D_ZONE_ROOFS_ENABLED);
  // Every room's props stay visible, in play and in the editors (Gather-style); no room is isolated.
  const doors = layout?.doors ?? [];
  pruneMap2dDoorAnimations(new Set(doors.map(door => door.id)));
  const doorProgress = new Map<string, number>();
  let doorAnimationActive = false;
  const wallsById = layout ? map2dWallsById(layout) : null;
  if (layout) for (const door of doors) {
    const wall = wallsById?.get(door.wallId);
    if (!wall || door.kind === "opening") continue;
    const progress = map2dDoorProgress(door.id,
      wall.x + (wall.axis === "horizontal" ? door.offset : 0),
      wall.z + (wall.axis === "vertical" ? door.offset : 0), everybody, nowMs, roomOccupied(doorRoom(door.id, zones), everybody));
    doorProgress.set(door.id, progress.progress);
    doorAnimationActive ||= progress.animating;
  }
  const deepObstacles: DeepObstacle[] = [];
  for (const wall of layout ? map2dWallDrawItems(layout) : []) {
    if (!wallVisible(wall.visualBounds, projection)) continue;
    if (wall.bounds && wall.bounds.near - wall.bounds.far > DEEP_OBSTACLE_MIN_DEPTH_M) deepObstacles.push(wall.bounds);
    items.push({ depth: wall.depth(doorProgress), elevation: 0, order: 0, draw: behind(wall.stands, wall.stands)(actors => wall.draw(ctx, projection, actors, doorProgress)) });
  }
  const hasElevatedProps = props.some(prop => (prop.elevation ?? 0) > 0);
  const supportIndex = hasElevatedProps
    ? cachedSupportIndex(layout?.props ?? props)
    : null;
  const hung = layout ? wallThings(layout) : undefined;
  for (const prop of props) {
    if (covered.some(zone => isInsideZone(prop, zone))) continue;
    // The 2D map draws every prop on screen, however far from the player (no render distance); only
    // props wholly off screen are skipped, which costs nothing to see.
    const onScreen = worldToScreen(projection, prop);
    const marginPx = (Math.max(prop.width, prop.depth) + MAP2D_OFFSCREEN_MARGIN_M) * projection.pxPerM;
    if (onScreen.x < -marginPx || onScreen.x > projection.widthPx + marginPx || onScreen.y < -marginPx || onScreen.y > projection.heightPx + marginPx) continue;
    const widthPx = prop.width * projection.pxPerM;
    const depthPx = prop.depth * projection.pxPerM;

    const center = worldToScreen(projection, prop);
    const cosine = Math.abs(Math.cos(prop.rotation));
    const sine = Math.abs(Math.sin(prop.rotation));
    const halfWidthPx = (cosine * prop.width + sine * prop.depth) * projection.pxPerM / 2;
    const halfDepthPx = (sine * prop.width + cosine * prop.depth) * projection.pxPerM / 2;
    const definition = roomPropDefinition(prop.asset);
    const elevationPx = (prop.elevation ?? 0) * MAP2D_VERTICAL_LIFT_RATIO * projection.pxPerM;
    const liftPx = (isCivicForestThicket(prop) ? 3.5 : definition?.height ?? 0) * MAP2D_VERTICAL_LIFT_RATIO * projection.pxPerM;
    if (center.x + halfWidthPx < 0 || center.x - halfWidthPx > projection.widthPx
      || center.y - elevationPx + halfDepthPx < 0
      || center.y - elevationPx - halfDepthPx - liftPx > projection.heightPx) continue;

    const support = (prop.elevation ?? 0) > 0
      ? supportIndex?.find(prop.asset, prop.x, prop.z, prop.rotation, prop.id) ?? null
      : null;
    // Rugs and floor tiles lie under everything standing on them, whatever their centre.
    const flat = !isCivicForestThicket(prop) && isFlatGroundProp(definition, prop.elevation);
    const platform = isWalkOnPlatform(definition);
    const halfWidthM = halfWidthPx / projection.pxPerM, halfDepthM = halfDepthPx / projection.pxPerM, hidden = behind({ x: prop.x, z: prop.z, halfWidthM, halfDepthM }, prop);
    if (!flat && !platform && !prop.elevation && halfDepthM * 2 > DEEP_OBSTACLE_MIN_DEPTH_M)
      deepObstacles.push({ left: prop.x - halfWidthM, right: prop.x + halfWidthM, far: prop.z - halfDepthM, near: prop.z + halfDepthM });
    // Standing props sort by their near (south) edge, as Gather y-sorts by an object's base, so a person
    // standing just in front of a desk draws over it and one behind it is hidden by it.
    const nearEdgeZ = (support ? support.prop.z + map2dHalfDepthM(support.prop) : prop.z + halfDepthPx / projection.pxPerM);
    // A seat in use draws just behind the person on it; its front parts are drawn again just in front (F3).
    const sitter = seated.get(prop.id);
    if (sitter && boxModelFor(prop.asset)) {
      const anchor = { z: sitter.z - prop.z, y: (sitter.elevation ?? 0) - (prop.elevation ?? 0) };
      const place = worldToScreen(projection, prop, prop.elevation ?? 0);
      items.push({ depth: sitter.z, elevation: (sitter.elevation ?? 0) + 1e-3, order: 3,
        draw: hidden(() => drawSeatFront(ctx, prop.asset, anchor, { rotationRad: prop.rotation, x: place.x, y: place.y, pxPerM: projection.pxPerM, dpr: projection.dpr })) });
    }
    // Shadows and light pools of standing props lie on the ground layer, under every person (G3).
    if (!flat && !(prop.elevation ?? 0)) items.push({ depth: GROUND_SHADOW_DEPTH, elevation: 0, order: 0, draw: hidden(() => drawMap2dPropGround(ctx, projection, prop)) });
    if (throwsLight(prop)) items.push({ depth: GROUND_LIGHT_DEPTH, elevation: 0, order: 0, draw: hidden(() => drawPropLight(ctx, projection, prop)) });
    const onWall = hung?.get(prop.id);
    if (onWall && !onWall.inSight && !zoneVisibility.editProps) continue;
    items.push({ depth: flat ? Number.NEGATIVE_INFINITY : onWall?.inSight ? prop.z : platform ? PLATFORM_DEPTH : sitter ? sitter.z - 1e-3 : nearEdgeZ, elevation: prop.elevation ?? 0, order: 1,
      draw: hidden(() => {
        if (onWall && !onWall.inSight) { ctx.save(); ctx.globalAlpha = THROUGH_WALL_ALPHA; }
        drawMap2dProp(ctx, projection, onWall?.shown ?? prop);
        if (onWall && !onWall.inSight) ctx.restore();
      }) });
  }
  for (const actor of actors) {
    items.push({ depth: actor.seatPropId ? actor.z : actorSortDepth(actor, deepObstacles), elevation: actor.elevation ?? 0, order: 2,
      draw: behind({ x: actor.x, z: actor.z, halfWidthM: PERSON_HALF_WIDTH_M, halfDepthM: 0 })(() => actor.draw(ctx, projection)) });
  }
  for (const sign of signs) items.push({ depth: sign.depth, elevation: 0, order: 4, draw: behind(sign.stands)((people) => drawMap2dRoomSign(ctx, sign, people)) });
  for (const sign of villageSigns) items.push({ depth: sign.depth, elevation: 0, order: 4, draw: (people) => drawVillageSign(ctx, projection, sign, people) });
  items.sort((a, b) => a.depth - b.depth || a.elevation - b.elevation || a.order - b.order);
  for (const item of items) item.draw(everybody);
  const frosted = frostedZones(zones, localActor, zoneVisibility.lockedZoneIds ?? [], zoneVisibility.editing);
  drawMap2dFrostedZones(ctx, projection, frosted);
  // One can read the name of a locked room through its frosted glass.
  const frost = frosted.flatMap((zone) => map2dFrostRect(projection, zone) ?? []);
  for (const sign of signs) if (frost.some(({ x, y, width, height }) => sign.leftPx < x + width && sign.leftPx + sign.widthPx > x && sign.topPx < y + height && sign.topPx + sign.heightPx > y)) drawMap2dRoomSign(ctx, sign, everybody);
  return doorAnimationActive;
}
