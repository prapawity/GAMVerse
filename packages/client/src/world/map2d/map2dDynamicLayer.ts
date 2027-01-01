import { creatureRiderHeightM, isAnimatedTransporter, creatureDriverVisible } from "../vehicles/creatureRider";
import { drawHorseRider } from "./horseDrawing";
import type { Map2dPresentation } from "./map2dPresentation";
import { isComputerSeat, isRoomPropBed, parseRoomPropSeatReference, nearestInteractiveProp, type RoomLayoutProp } from "@gammyverse/shared";
import { MAP2D_COLORS } from "./constants";
import { MARKER, strokeMarker } from "./map2dMarkers";
import { drawMap2dNote } from "./map2dPaper";
import { propBoxOnScreen } from "./map2dPropEditing";
import { worldToScreen, type Map2dPoint, type Map2dProjection } from "./map2dProjection";
import type { AvatarPose } from "./avatarPoseSmoother";
import type { AvatarPortraits } from "./avatarPortraits";
import { map2dNamePillTopPx } from "./avatarPortraitGeometry";
import { drawMap2dAvatar, drawMap2dSpeakingRing, isUploadedCharacter, type RestingPlace } from "./map2dAvatarDrawing";
import { drawMap2dLooseBadge, drawMap2dNameTags, placeMap2dNameTags, type Map2dNameTag } from "./map2dNameTags";
import { NAME_TAG } from "../people/personTag";
import type { NameRect } from "../people/nameLayout";
import type { Map2dPlayer } from "./map2dAvatarVisual";
import { AVATAR_SCREEN_HEIGHT_M } from "./avatarSpriteGeometry";
import { map2dRestingPlayers } from "./map2dRestingPlayers";
import { map2dPetActor } from "./map2dPetDrawing";
import type { PetCompanions } from "../pets/petCompanion";
import { personOnScreen } from "./map2dVisiblePeople";
import type { Map2dActorPoint } from "./map2dWallDrawing";
import { worldLabels } from "../worldLabels";
export type { Map2dPlayer } from "./map2dAvatarVisual";
export type Map2dDecoration = { sessionId: string; text: string; expiresAtMs: number };
const FULL_CIRCLE_RAD = Math.PI * 2;
const INTERACTION_RING_GAP_PX = 4, MARKER_WIDTH_PX = 3;
const DESTINATION_RADIUS_PX = 20, DESTINATION_CROSS_PX = 6;
const NOTE_GAP_PX = 6;

export type Map2dSceneActor = {
  x: number;
  z: number;
  elevation?: number;
  local: boolean;
  /** The prop this actor sits or lies on, so the 2D scene can draw that prop's front parts over them (F3). */
  seatPropId?: string;
  /** Riders, dancers and uploaded models take more room than a standing person. */
  large?: boolean;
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
    if (isAnimatedTransporter(player.vehicleId) && !creatureDriverVisible(player.vehicleId)) return;
    drawMap2dAvatar(ctx, p, { ...player, sittingPropId: undefined, thing: undefined, visual: { motion: "seated", stridePhaseRad: 0 } }, portraits);
    return;
  }
  if (player.ridingHorse) return drawHorseRider(ctx, p, player, portraits, idleNowMs);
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
  /** Gets the actors to draw, and where everybody is, for doors and rooms. */
  drawScene?: (actors: readonly Map2dSceneActor[], everybody: readonly Map2dActorPoint[]) => void,
  afterScene?: () => void,
  pets?: Pick<PetCompanions, "get">,
  idleAnimationsEnabled = false,
  signs: readonly NameRect[] = [],
): readonly Map2dNameTag[] {
  const everybody = map2dRestingPlayers(players, layoutProps);
  players = new Map(Array.from(everybody).filter(([id, player]) => id === localId || personOnScreen(p, player)));
  if (presentation !== "simplified") {
    portraits?.setActiveCharacters(Array.from(players.values(), player => player.characterId).filter(isUploadedCharacter));
  }
  const actors: Map2dSceneActor[] = Array.from(players, ([id, player]) => ({
    x: player.x,
    z: player.z,
    elevation: player.renderElevationM ?? 0,
    local: id === localId,
    large: Boolean(player.ridingHorse || player.vehicleId || player.visual?.danceElapsedS !== undefined || isUploadedCharacter(player.characterId)),
    seatPropId: creatureRiderHeightM(player.vehicleId) ? player.vehiclePropId || `auto-vehicle:${id}` : player.sittingPropId && !player.vehicleId ? parseRoomPropSeatReference(player.sittingPropId)?.propId : undefined,
    draw: (target: CanvasRenderingContext2D, projection: Map2dProjection) =>
      drawAvatarBody(target, projection, id, speaking.has(player.username.toLocaleLowerCase()) ? { ...player, talking: true } : player, localId, portraits, presentation, layoutProps, idleAnimationsEnabled ? nowMs : undefined),
  }));
  if (presentation !== "simplified") for (const id of players.keys()) {
    const pet = pets?.get(id);
    if (pet) actors.push(map2dPetActor(id, pet, idleAnimationsEnabled ? nowMs : undefined));
  }
  if (drawScene) drawScene(actors, Array.from(everybody, ([id, { x, z }]) => ({ x, z, local: id === localId })));
  else for (const actor of actors.sort((a, b) => a.z - b.z)) actor.draw(ctx, p);
  afterScene?.();
  const tags = placeMap2dNameTags(ctx, p, players, localId, speaking, hiddenNameIds, signs), named = new Set(tags.map((tag) => tag.sessionId));
  for (const [id, player] of players) {
    if (!player.vehicleId && speaking.has(player.username.toLocaleLowerCase())) drawMap2dSpeakingRing(ctx, p, player);
    if (!named.has(id)) drawMap2dLooseBadge(ctx, p, player, speaking);
  }
  drawMap2dNameTags(ctx, tags);
  for (const [id, text] of wordsOf(decorations, nowMs)) {
    const player = players.get(id);
    if (!player) continue;
    const { x, y } = worldToScreen(p, player, player.renderElevationM), tag = tags.find((one) => one.sessionId === id);
    drawMap2dNote(ctx, p, text, x, (tag?.topPx ?? map2dNamePillTopPx(y, AVATAR_SCREEN_HEIGHT_M * p.pxPerM, NAME_TAG.fontPx)) - NOTE_GAP_PX);
  }
  return tags;
}
/** Everything that somebody says right now, in one text per person. */
function wordsOf(decorations: readonly Map2dDecoration[], nowMs: number): ReadonlyMap<string, string> {
  const words = new Map<string, string>();
  for (const { sessionId, text, expiresAtMs } of decorations) if (expiresAtMs > nowMs) words.set(sessionId, words.has(sessionId) ? `${words.get(sessionId)} ${text}` : text);
  return words;
}

export function drawMap2dInteraction(
  ctx: CanvasRenderingContext2D,
  projection: Map2dProjection,
  props: readonly RoomLayoutProp[],
  local: AvatarPose | undefined,
): void {
  const prop = local && nearestInteractiveProp(props, local);
  if (!prop) return;
  const { x, y } = worldToScreen(projection, prop);
  ctx.beginPath();
  ctx.arc(x, y, (Math.max(prop.width, prop.depth) * projection.pxPerM) / 2 + INTERACTION_RING_GAP_PX, 0, FULL_CIRCLE_RAD);
  strokeMarker(ctx, MARKER.own, MARKER_WIDTH_PX);
  drawMap2dNote(ctx, projection, `X · ${worldLabels().open}`, x, propBoxOnScreen(projection, prop).top - NOTE_GAP_PX);
}

export function drawMap2dDestination(ctx: CanvasRenderingContext2D, projection: Map2dProjection, destination: Map2dPoint): void {
  const { x, y } = worldToScreen(projection, destination), arm = DESTINATION_CROSS_PX;
  ctx.beginPath();
  ctx.arc(x, y, DESTINATION_RADIUS_PX, 0, FULL_CIRCLE_RAD);
  for (const side of [-1, 1]) { ctx.moveTo(x - arm, y - arm * side); ctx.lineTo(x + arm, y + arm * side); }
  strokeMarker(ctx, MARKER.own, MARKER_WIDTH_PX);
}
