import type { Map2dPresentation } from "./map2dPresentation";
import { isComputerSeat, isRoomPropBed, parseRoomPropSeatReference, nearestInteractiveProp, type RoomLayoutProp } from "@gammyverse/shared";
import { MAP2D_COLORS, MAP2D_FONT_PX, MAP2D_NAME_OFFSET_PX } from "./constants";
import { worldToScreen, type Map2dPoint, type Map2dProjection } from "./map2dProjection";
import type { AvatarPose } from "./avatarPoseSmoother";
import type { AvatarPortraits } from "./avatarPortraits";
import { map2dNamePillTopPx } from "./avatarPortraitGeometry";
import { drawMap2dAvatar, drawMap2dSpeakingRing, isUploadedCharacter, type RestingPlace } from "./map2dAvatarDrawing";
import { drawMap2dLooseBadge, drawMap2dNameTags, placeMap2dNameTags, type Map2dNameTag } from "./map2dNameTags";
import { NAME_TAG } from "../people/personTag";
import type { Map2dPlayer } from "./map2dAvatarVisual";
import { AVATAR_SCREEN_HEIGHT_M } from "./avatarSpriteGeometry";
import { map2dRestingPlayers } from "./map2dRestingPlayers";
import { map2dPetActor } from "./map2dPetDrawing";
import type { PetSpriteAtlases } from "./petSpriteAtlases";
export type { Map2dPlayer } from "./map2dAvatarVisual";
export type Map2dDecoration = { sessionId: string; text: string; expiresAtMs: number };
const FULL_CIRCLE_RAD = Math.PI * 2;
const AVATAR_RING_GAP_PX = 4;
const DESTINATION_RADIUS_PX = 20;
const DESTINATION_LINE_PX = 4;
const DESTINATION_DOT_PX = 5;
const DESTINATION_EDGE_PX = 2;
const DESTINATION_COLOR = "#ffffff";
const DESTINATION_EDGE_COLOR = "#3b2414";
const DECORATION_GAP_PX = 20;
const DECORATION_RISE_PX = 12;
const DECORATION_ANIMATION_PERIOD_MS = 600;
const MAP2D_ACTOR_RENDER_DISTANCE_M = 60;

export type Map2dSceneActor = {
  x: number;
  z: number;
  elevation?: number;
  local: boolean;
  /** The prop this actor sits or lies on, so the 2D scene can draw that prop's front parts over them (F3). */
  seatPropId?: string;
  draw(ctx: CanvasRenderingContext2D, projection: Map2dProjection): void;
};

function drawAvatarBody(ctx: CanvasRenderingContext2D, p: Map2dProjection, id: string, player: Map2dPlayer,
  localId: string | null, portraits: AvatarPortraits | undefined,
  presentation: Map2dPresentation, layoutProps: readonly RoomLayoutProp[], idleNowMs?: number): void {
  const local = id === localId;
  if (presentation === "simplified") {
    const screen = worldToScreen(p, player);
    ctx.fillStyle = local ? MAP2D_COLORS.local : MAP2D_COLORS.avatar;
    ctx.beginPath(); ctx.arc(screen.x, screen.y, 4, 0, FULL_CIRCLE_RAD); ctx.fill();
    return;
  }
  if (player.vehicleId) {
    drawMap2dAvatar(ctx, p, { ...player, sittingPropId: undefined, visual: { motion: "seated", stridePhaseRad: 0 } }, portraits);
    return;
  }
  drawMap2dAvatar(ctx, p, player, portraits, restingPlace(player.sittingPropId, layoutProps), idleNowMs);
}

function restingPlace(seat: string | undefined, props: readonly RoomLayoutProp[]): RestingPlace | undefined {
  if (!seat) return undefined;
  const { propId } = parseRoomPropSeatReference(seat);
  if (props.some((prop) => prop.id === propId && isRoomPropBed(prop.asset))) return "bed";
  return isComputerSeat(seat, props) ? "computer" : undefined;
}

/** Draws everything that moves. Returns where the names are, so that a press on one can find its person. */
export function drawMap2dDynamic(
  ctx: CanvasRenderingContext2D,
  p: Map2dProjection,
  players: ReadonlyMap<string, Map2dPlayer>,
  localId: string | null,
  speaking: ReadonlySet<string>,
  decorations: readonly Map2dDecoration[],
  nowMs: number,
  portraits?: AvatarPortraits,
  presentation: Map2dPresentation = "immersive",
  _movingVehicleProps: readonly RoomLayoutProp[] = [],
  hiddenNameIds: ReadonlySet<string> = new Set(),
  layoutProps: readonly RoomLayoutProp[] = [],
  drawScene?: (actors: readonly Map2dSceneActor[]) => void,
  afterScene?: () => void,
  petSprites?: PetSpriteAtlases,
  idleAnimationsEnabled = false,
): readonly Map2dNameTag[] {
  players = map2dRestingPlayers(players, layoutProps);
  const renderDistanceSquared = MAP2D_ACTOR_RENDER_DISTANCE_M * MAP2D_ACTOR_RENDER_DISTANCE_M;
  players = new Map(Array.from(players).filter(([id, player]) => {
    if (id === localId || presentation === "simplified") return true;
    const dx = player.x - p.center.x;
    const dz = player.z - p.center.z;
    return dx * dx + dz * dz <= renderDistanceSquared;
  }));
  if (presentation !== "simplified") {
    portraits?.setActiveCharacters(Array.from(players.values(), player => player.characterId).filter(isUploadedCharacter));
    petSprites?.setActivePets(Array.from(players.values(), player => player.petId));
  }
  const actors: Map2dSceneActor[] = Array.from(players, ([id, player]) => ({
    x: player.x,
    z: player.z,
    elevation: player.renderElevationM ?? 0,
    local: id === localId,
    seatPropId: player.sittingPropId && !player.vehicleId ? parseRoomPropSeatReference(player.sittingPropId)?.propId : undefined,
    draw: (target: CanvasRenderingContext2D, projection: Map2dProjection) =>
      drawAvatarBody(target, projection, id, player, localId, portraits, presentation, layoutProps, idleAnimationsEnabled ? nowMs : undefined),
  }));
  if (presentation !== "simplified") for (const [id, player] of players) {
    const pet = map2dPetActor(id, player, petSprites, nowMs);
    if (pet) actors.push(pet);
  }
  if (drawScene) drawScene(actors);
  else for (const actor of actors.sort((a, b) => a.z - b.z)) actor.draw(ctx, p);
  afterScene?.();
  const tags = placeMap2dNameTags(ctx, p, players, localId, speaking, hiddenNameIds), named = new Set(tags.map((tag) => tag.sessionId));
  for (const [id, player] of players) {
    if (!player.vehicleId && speaking.has(player.username.toLocaleLowerCase())) drawMap2dSpeakingRing(ctx, p, player);
    if (!named.has(id)) drawMap2dLooseBadge(ctx, p, player, speaking);
  }
  drawMap2dNameTags(ctx, tags);
  for (const decoration of decorations) {
    const player = players.get(decoration.sessionId);
    if (!player || decoration.expiresAtMs <= nowMs) continue;
    const screen = worldToScreen(p, player, player.renderElevationM);
    ctx.fillStyle = MAP2D_COLORS.text;
    ctx.font = `${MAP2D_FONT_PX}px system-ui`;
    ctx.textAlign = "center";
    ctx.fillText(
      decoration.text,
      screen.x,
      map2dNamePillTopPx(screen.y, AVATAR_SCREEN_HEIGHT_M * p.pxPerM, NAME_TAG.fontPx) -
        DECORATION_GAP_PX -
        Math.sin(nowMs / DECORATION_ANIMATION_PERIOD_MS) * DECORATION_RISE_PX,
    );
  }
  return tags;
}

export function drawMap2dInteraction(
  ctx: CanvasRenderingContext2D,
  projection: Map2dProjection,
  props: readonly RoomLayoutProp[],
  local: AvatarPose | undefined,
): void {
  if (!local) return;
  const prop = nearestInteractiveProp(props, local);
  if (!prop) return;
  const screen = worldToScreen(projection, prop);
  ctx.strokeStyle = MAP2D_COLORS.local;
  ctx.beginPath();
  ctx.arc(
    screen.x,
    screen.y,
    (Math.max(prop.width, prop.depth) * projection.pxPerM) / 2 +
      AVATAR_RING_GAP_PX,
    0,
    FULL_CIRCLE_RAD,
  );
  ctx.stroke();
  ctx.fillStyle = MAP2D_COLORS.text;
  ctx.fillText("X to open", screen.x, screen.y - MAP2D_NAME_OFFSET_PX);
}

/** The mark on the pressed place: light with a dark edge, so that it shows on grass, stone and wood alike. */
export function drawMap2dDestination(
  ctx: CanvasRenderingContext2D,
  projection: Map2dProjection,
  destination: Map2dPoint,
): void {
  const screen = worldToScreen(projection, destination);
  const ring = (widthPx: number, color: string) => {
    ctx.strokeStyle = color; ctx.lineWidth = widthPx;
    ctx.beginPath(); ctx.arc(screen.x, screen.y, DESTINATION_RADIUS_PX, 0, FULL_CIRCLE_RAD); ctx.stroke();
  };
  const dot = (radiusPx: number, color: string) => {
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(screen.x, screen.y, radiusPx, 0, FULL_CIRCLE_RAD); ctx.fill();
  };
  ctx.save();
  ring(DESTINATION_LINE_PX + 2 * DESTINATION_EDGE_PX, DESTINATION_EDGE_COLOR);
  dot(DESTINATION_DOT_PX + DESTINATION_EDGE_PX, DESTINATION_EDGE_COLOR);
  ring(DESTINATION_LINE_PX, DESTINATION_COLOR);
  dot(DESTINATION_DOT_PX, DESTINATION_COLOR);
  ctx.restore();
}
