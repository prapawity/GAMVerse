import { signatureFrame } from "../../assets/signatures/timeline";
import { paintSignature, suppliedSignatureEffect } from "./suppliedSignatureEffect";
import { drawOriginalSignatureEffect } from "./originalSignatureEffect";
import { outlinedAvatarFrame, outlineSourcePx } from "./avatarOutline";
import { sampleAvatarDance } from "../avatarDance";
import { MARKER, strokeMarker } from "./map2dMarkers";
import { worldToScreen, type Map2dProjection } from "./map2dProjection";
import { map2dHeadRadiusPx } from "./avatarPortraitGeometry";
import type { AvatarPortraits } from "./avatarPortraits";
import type { Map2dPlayer, Map2dAvatarVisual } from "./map2dAvatarVisual";
import { AVATAR_SCREEN_HEIGHT_M, AVATAR_SPRITE_TARGET_HEIGHT_M, avatarMarkerScale, avatarSpriteIdleCycle, avatarSpriteIdlePoseIndex, avatarSpriteScreenRect, avatarSpriteSourceRect } from "./avatarSpriteGeometry";
import { drawPerson } from "./personSprites";
import { markMoving } from "./spriteCanvas";
import { personActivity } from "../people/personActivity";
import { personMoment } from "@gammyverse/shared";

const FULL_CIRCLE_RAD = Math.PI * 2;
const MS_PER_S = 1000;
const SPEAKING_RING_GAP_PX = 8;
const SPEAKING_RING_WIDTH_PX = 3;
type DrawablePlayer = Map2dPlayer & { visual?: Map2dAvatarVisual };

export const isUploadedCharacter = (characterId: string | undefined): characterId is string => Boolean(characterId?.startsWith("custom-"));

/** Whose look an uploaded model has until its own picture is ready. One for all, so that it is painted only once. */
const UPLOAD_STAND_IN = "upload-stand-in";

/** What somebody rests on, when it changes the pose. */
export type RestingPlace = "bed" | "computer";

/** @param nowMs the clock of idle movement; without it people stand still. */
export function drawMap2dAvatar(ctx: CanvasRenderingContext2D, p: Map2dProjection, player: DrawablePlayer,
  portraits?: Pick<AvatarPortraits, "get">, resting?: RestingPlace, nowMs?: number): void {
  const screen = worldToScreen(p, player, player.renderElevationM);
  const visual: Map2dAvatarVisual = resting === "bed" ? { motion: "lying", stridePhaseRad: 0 }
    : player.visual ?? { motion: player.sittingPropId || player.ridingHorse ? "seated" : "idle", stridePhaseRad: 0 };
  const uploaded = isUploadedCharacter(player.characterId) ? portraits?.get(player.characterId) : undefined;
  if (uploaded) { drawUploadedAvatar(ctx, p, player, visual, uploaded, nowMs); return; }
  const activity = personActivity({
    moving: visual.motion === "walking", seated: visual.motion === "seated", working: resting === "computer", lying: visual.motion === "lying",
    dancing: visual.danceElapsedS !== undefined, handRaised: player.handRaised, stride: visual.stridePhaseRad / FULL_CIRCLE_RAD,
    talking: player.talking, gesture: player.gesture, thing: player.thing,
  });
  const timeS = visual.danceElapsedS ?? (nowMs === undefined ? 0 : nowMs / MS_PER_S);
  const moment = personMoment(activity, timeS, nowMs === undefined ? 0 : shiftOf(player.username));
  if ((nowMs !== undefined && visual.motion !== "walking") || (player.gesture && moment.upper && !player.gestureStill)) markMoving();
  const signature = signatureFrame(player.characterId, visual.danceElapsedS);
  const pixels = signature && suppliedSignatureEffect(player.characterId, visual.danceElapsedS, player.rotation);
  if (signature) markMoving();
  if (pixels) paintSignature(ctx, pixels, screen.x, screen.y, p.pxPerM, true);
  drawPerson(ctx, isUploadedCharacter(player.characterId) ? UPLOAD_STAND_IN : player.characterId ?? player.username, moment,
    { rotationRad: player.rotation, x: screen.x, y: screen.y, pxPerM: p.pxPerM, dpr: p.dpr, shadow: visual.motion !== "seated" && visual.motion !== "lying" }, signature);
  if (pixels) paintSignature(ctx, pixels, screen.x, screen.y, p.pxPerM, false);
  if (!signature && drawOriginalSignatureEffect(ctx, player.characterId, visual.danceElapsedS, screen.x, screen.y, p.pxPerM)) markMoving();
}
/** 0..1 from a name, so that people do not breathe in step. */
function shiftOf(name: string): number {
  let sum = 0;
  for (let i = 0; i < name.length; i += 1) sum = (sum * 31 + name.charCodeAt(i)) % 997;
  return sum / 997;
}

function drawUploadedAvatar(ctx: CanvasRenderingContext2D, p: Map2dProjection, player: DrawablePlayer, visual: Map2dAvatarVisual, sprite: HTMLCanvasElement, nowMs?: number): void {
  const screen = worldToScreen(p, player, player.renderElevationM);
  ctx.save();
  const dance = visual.danceElapsedS === undefined ? undefined : sampleAvatarDance(visual.danceElapsedS, AVATAR_SPRITE_TARGET_HEIGHT_M / 2);
  if (dance) {
    const centerY = screen.y - AVATAR_SCREEN_HEIGHT_M * p.pxPerM / 2;
    ctx.translate(screen.x, centerY - dance.liftM * p.pxPerM);
    ctx.rotate(dance.pitchRad + dance.rollRad);
    ctx.translate(-screen.x, -centerY);
  }
  const idleCycleMs = nowMs === undefined ? undefined : avatarSpriteIdleCycle(sprite);
  const idlePose = idleCycleMs && nowMs !== undefined ? avatarSpriteIdlePoseIndex(nowMs, idleCycleMs) : 0;
  const source = avatarSpriteSourceRect(player.rotation + (dance?.yawRad ?? 0), visual, idlePose);
  const target = avatarSpriteScreenRect(screen.x, screen.y, p.pxPerM), targetY = visual.motion === "lying" ? screen.y - target.height / 2 : target.y;
  ctx.imageSmoothingEnabled = target.width < source.width;
  // Outlined like the props (avatarOutline.ts); the outline padding grows the drawn rect by the same ratio.
  const outline = outlineSourcePx(source.width, target.width, 1), frame = outlinedAvatarFrame(sprite, source, outline), k = target.width / source.width;
  ctx.drawImage(frame, target.x - outline * k, targetY - outline * k, frame.width * k, frame.height * k);
  ctx.restore();
}
/** A ring around the feet of somebody who talks, drawn after all people so that nobody covers it. */
export function drawMap2dSpeakingRing(ctx: CanvasRenderingContext2D, p: Map2dProjection, player: Map2dPlayer): void {
  const screen = worldToScreen(p, player, player.renderElevationM), scale = avatarMarkerScale(p.pxPerM);
  ctx.beginPath();
  ctx.arc(screen.x, screen.y, map2dHeadRadiusPx(p.pxPerM) + SPEAKING_RING_GAP_PX * scale, 0, FULL_CIRCLE_RAD);
  strokeMarker(ctx, MARKER.speaking, SPEAKING_RING_WIDTH_PX * scale);
}
