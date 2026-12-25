import { wallVisible } from "./map2dWallVisibility";
import { isCivicForestThicket } from "../civicForest";
import { boxModelFor } from "../../assets/boxModels/boxModels";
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
import { hillCovers, type StandingThing } from "./map2dHillCover";
import type { Map2dGround } from "./map2dGround";
import { doorRoom, roomOccupied } from "../doorOccupancy";
import { createRoomPropSupportIndex, roomPropDefinition, type RoomLayout, type RoomLayoutProp } from "@gammyverse/shared";
import { drawMap2dProp } from "./map2dPropDrawing";
import { MAP2D_VERTICAL_LIFT_RATIO, worldToScreen, type Map2dProjection } from "./map2dProjection";
import { map2dWallDrawItems, map2dWallsById, type Map2dActorPoint } from "./map2dWallDrawing";
import { pruneMap2dPropLod } from "./map2dPropLod";
import { map2dDoorProgress, pruneMap2dDoorAnimations } from "./map2dDoorAnimation";
import type { Map2dSceneActor } from "./map2dDynamicLayer";
import { coveredZones, frostedZones, isInsideZone, MAP2D_ZONE_ROOFS_ENABLED } from "../zoneVisibility";
import { drawMap2dFrostedZones } from "./map2dFrostedZones";

const MAP2D_ACTOR_OVERLAY_RENDER_DISTANCE_M = 60;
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

type DrawItem = { depth: number; elevation: number; order: number; draw(actors: readonly Map2dActorPoint[]): void };
type Map2dZoneVisibility = { editing: boolean; editProps: boolean; currentPrivateZoneId?: string | null; lockedZoneIds?: readonly string[] };

/** Draw wall segments and props in world depth order so foreground walls occlude furniture. */
export function drawMap2dSceneOverlay(
  ctx: CanvasRenderingContext2D,
  projection: Map2dProjection,
  props: readonly RoomLayoutProp[],
  layout: RoomLayout | null,
  actors: readonly Map2dSceneActor[] = [],
  nowMs = performance.now(),
  distanceFocus?: { x: number; z: number },
  zoneVisibility: Map2dZoneVisibility = { editing: false, editProps: false },
  ground?: Pick<Map2dGround, "drawPart">,
): boolean {
  const currentPropIds = new Set(props.map(prop => prop.id));
  pruneMap2dPropLod(currentPropIds);
  const items: DrawItem[] = [];
  const actorPoints = actors.map(({ x, z, local }) => ({ x, z, local }));
  const seated = new Map(actors.filter((actor) => actor.seatPropId).map((actor) => [actor.seatPropId!, actor]));
  const localActor = actorPoints.find(actor => actor.local);
  // Match the 3D renderer: normal play follows the local character, while
  // editor views use their camera focus supplied by the caller.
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
      wall.z + (wall.axis === "vertical" ? door.offset : 0), actorPoints, nowMs, roomOccupied(doorRoom(door.id, zones), actorPoints));
    doorProgress.set(door.id, progress.progress);
    doorAnimationActive ||= progress.animating;
  }
  const deepObstacles: DeepObstacle[] = [], standing: StandingThing[] = [];
  for (const wall of layout ? map2dWallDrawItems(layout) : []) {
    if (!wallVisible(wall.visualBounds, projection)) continue;
    if (wall.bounds && wall.bounds.near - wall.bounds.far > DEEP_OBSTACLE_MIN_DEPTH_M) deepObstacles.push(wall.bounds);
    items.push({ depth: wall.depth(doorProgress), elevation: 0, order: 0, draw: actors => wall.draw(ctx, projection, actors, doorProgress) });
  }
  const hasElevatedProps = props.some(prop => (prop.elevation ?? 0) > 0);
  const supportIndex = hasElevatedProps
    ? cachedSupportIndex(layout?.props ?? props)
    : null;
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
    const halfWidthM = halfWidthPx / projection.pxPerM, halfDepthM = halfDepthPx / projection.pxPerM;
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
        draw: () => drawSeatFront(ctx, prop.asset, anchor, { rotationRad: prop.rotation, x: place.x, y: place.y, pxPerM: projection.pxPerM }) });
    }
    if (!flat && !platform && !prop.elevation) standing.push({ x: prop.x, z: prop.z, halfWidthM, halfDepthM });
    // Shadows and light pools of standing props lie on the ground layer, under every person (G3).
    if (!flat && !(prop.elevation ?? 0)) items.push({ depth: GROUND_SHADOW_DEPTH, elevation: 0, order: 0, draw: () => drawMap2dPropGround(ctx, projection, prop) });
    if (throwsLight(prop)) items.push({ depth: GROUND_LIGHT_DEPTH, elevation: 0, order: 0, draw: () => drawPropLight(ctx, projection, prop) });
    items.push({ depth: flat ? Number.NEGATIVE_INFINITY : platform ? PLATFORM_DEPTH : sitter ? sitter.z - 1e-3 : nearEdgeZ, elevation: prop.elevation ?? 0, order: 1,
      draw: () => drawMap2dProp(ctx, projection, prop) });
  }
  for (const actor of actors) {
    const dx = actor.x - projection.center.x;
    const dz = actor.z - projection.center.z;
    if (dx * dx + dz * dz > MAP2D_ACTOR_OVERLAY_RENDER_DISTANCE_M * MAP2D_ACTOR_OVERLAY_RENDER_DISTANCE_M) continue;
    items.push({ depth: actor.seatPropId ? actor.z : actorSortDepth(actor, deepObstacles), elevation: actor.elevation ?? 0, order: 2, draw: () => actor.draw(ctx, projection) });
  }
  if (ground && projection.heightAt && layout?.floors) {
    const people = actors.map(({ x, z }): StandingThing => ({ x, z, halfWidthM: PERSON_HALF_WIDTH_M, halfDepthM: 0 }));
    for (const cover of hillCovers(layout.floors, projection.heightAt, [...people, ...standing])) items.push({ depth: cover.depth, elevation: 0, order: 4, draw: () => ground.drawPart(ctx, projection, cover) });
  }
  items.sort((a, b) => a.depth - b.depth || a.elevation - b.elevation || a.order - b.order);
  for (const item of items) item.draw(actorPoints);
  drawMap2dFrostedZones(ctx, projection, frostedZones(zones, localActor, zoneVisibility.lockedZoneIds ?? [], zoneVisibility.editing));
  return doorAnimationActive;
}
