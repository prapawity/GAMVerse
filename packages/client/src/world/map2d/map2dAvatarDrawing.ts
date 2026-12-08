import { outlinedAvatarFrame, outlineSourcePx } from "./avatarOutline";
import { sampleAvatarDance } from "../avatarDance";
import { MAP2D_COLORS } from "./constants";
import { worldToScreen, type Map2dProjection } from "./map2dProjection";
import { map2dHeadRadiusPx } from "./avatarPortraitGeometry";
import type { AvatarPortraits } from "./avatarPortraits";
import type { Map2dPlayer, Map2dAvatarVisual } from "./map2dAvatarVisual";
import { avatarSpriteIdleCycle, avatarSpriteIdlePoseIndex, avatarSpriteDanceDuration, avatarSpriteDancePoseIndex, avatarSpriteScreenRect, avatarSpriteSourceRect, avatarSpriteScale, AVATAR_DISPLAY_SCALE, AVATAR_SPRITE_TARGET_HEIGHT_M, avatarFallbackScale, avatarMarkerScale } from "./avatarSpriteGeometry";
import { drawAvatarFallback } from "./avatarSpriteFallback";

const FULL_CIRCLE_RAD = Math.PI * 2;
const AVATAR_NOTCH_LENGTH_PX = 7;
const AVATAR_NOTCH_HALF_WIDTH_PX = 3;
const AVATAR_RING_GAP_PX = 4;
const AVATAR_RING_WIDTH_PX = 2;
const STATUS_DOT_RADIUS_PX = 3;
const HAND_GLYPH = "✋";
const HAND_OFFSET_PX = 10;
const HAND_FONT_PX = 13;
const AVATAR_SHADOW_COLOR = "rgba(31, 25, 57, 0.42)";
const AVATAR_SHADOW_BLUR_MAX_PX = 2;
const AVATAR_SHADOW_BLUR_PER_M = 0.04;
const AVATAR_SHADOW_OFFSET_MAX_PX = 2;
type DrawablePlayer = Map2dPlayer & { visual?: Map2dAvatarVisual };

function drawRaisedHand(ctx: CanvasRenderingContext2D, xPx: number, yPx: number, radiusPx: number, scale: number): void {
  ctx.save();
  ctx.font = `${HAND_FONT_PX * scale}px system-ui`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(HAND_GLYPH, xPx + radiusPx + HAND_OFFSET_PX * scale, yPx);
  ctx.restore();
}
function outerRingRadiusPx(radiusPx: number, local: boolean, speaking: boolean, scale: number): number {
  if (speaking) return radiusPx + AVATAR_RING_GAP_PX * 2 * scale;
  if (local) return radiusPx + AVATAR_RING_GAP_PX * scale;
  return radiusPx;
}
export function drawMap2dAvatar(
  ctx: CanvasRenderingContext2D, p: Map2dProjection, player: DrawablePlayer,
  local: boolean, speaking: boolean, portraits: Pick<AvatarPortraits, "get"> | undefined, immersive: boolean, lying = false, idleNowMs?: number,
): void {
  const screen = worldToScreen(p, player, player.renderElevationM);
  const radiusPx = map2dHeadRadiusPx(p.pxPerM);
  const sprite = portraits?.get(player.characterId);
  const visual: Map2dAvatarVisual = lying ? { motion: "lying", stridePhaseRad: 0 }
    : player.visual ?? { motion: player.sittingPropId ? "seated" : "idle", stridePhaseRad: 0 };
  // The small full-body sprites can disappear against pale floors and busy
  // prop textures. A restrained contact shadow keeps their silhouette legible
  // without changing their world-sized footprint.
  ctx.save();
  ctx.shadowColor = AVATAR_SHADOW_COLOR;
  ctx.shadowBlur = Math.min(AVATAR_SHADOW_BLUR_MAX_PX, Math.max(1, p.pxPerM * AVATAR_SHADOW_BLUR_PER_M));
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = Math.min(AVATAR_SHADOW_OFFSET_MAX_PX, Math.max(1, p.pxPerM * 0.035));
  const clipDurationS = sprite && visual.danceElapsedS !== undefined ? avatarSpriteDanceDuration(sprite) : undefined;
  const dance = visual.danceElapsedS === undefined || clipDurationS ? undefined : sampleAvatarDance(visual.danceElapsedS, AVATAR_SPRITE_TARGET_HEIGHT_M / 2);
  if (dance) {
    const centerY = screen.y - AVATAR_DISPLAY_SCALE * AVATAR_SPRITE_TARGET_HEIGHT_M * p.pxPerM / 2;
    ctx.translate(screen.x, centerY - dance.liftM * p.pxPerM);
    ctx.rotate(dance.pitchRad + dance.rollRad);
    ctx.translate(-screen.x, -centerY);
  }
  if (sprite) {
    const idleCycleMs = idleNowMs === undefined ? undefined : avatarSpriteIdleCycle(sprite);
    const idlePose = clipDurationS && visual.danceElapsedS !== undefined ? avatarSpriteDancePoseIndex(visual.danceElapsedS, clipDurationS)
      : idleCycleMs && idleNowMs !== undefined ? avatarSpriteIdlePoseIndex(idleNowMs, idleCycleMs) : 0;
    const source = avatarSpriteSourceRect(player.rotation + (dance?.yawRad ?? 0), visual, idlePose);
    const target = avatarSpriteScreenRect(screen.x, screen.y, p.pxPerM);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    const targetY = lying ? screen.y - target.height / 2 : target.y;
    if (typeof document === "undefined") ctx.drawImage(sprite, source.x, source.y, source.width, source.height, target.x, targetY, target.width, target.height);
    else {
      // Outlined like the props (avatarOutline.ts); the outline padding grows the drawn rect by the same ratio.
      const outline = outlineSourcePx(source.width, target.width, 1);
      const frame = outlinedAvatarFrame(sprite, source, outline);
      const k = target.width / source.width;
      ctx.drawImage(frame, target.x - outline * k, targetY - outline * k, frame.width * k, frame.height * k);
    }
  } else drawAvatarFallback(ctx, screen.x, screen.y, player, visual, avatarFallbackScale(p.pxPerM));
  ctx.restore();
  const markerScale = avatarMarkerScale(p.pxPerM);
  const notchRadiusPx = outerRingRadiusPx(radiusPx, local, speaking, markerScale);
  if (immersive && !local) drawFacing(ctx, screen.x, screen.y, notchRadiusPx, player.rotation, markerScale);
}
/** Indicators form a separate pass so later portraits cannot cover active participants. */
export function drawMap2dAvatarIndicators(ctx: CanvasRenderingContext2D, p: Map2dProjection,
  player: Map2dPlayer, local: boolean, speaking: boolean): void {
  const screen = worldToScreen(p, player, player.renderElevationM);
  const radiusPx = map2dHeadRadiusPx(p.pxPerM);
  const scale = avatarMarkerScale(p.pxPerM);
  if (speaking) drawPlayerRing(ctx, screen.x, screen.y, radiusPx + AVATAR_RING_GAP_PX * 2 * scale, MAP2D_COLORS.speaking, scale);
  ctx.beginPath();
  ctx.arc(screen.x + radiusPx, screen.y + radiusPx, STATUS_DOT_RADIUS_PX * scale, 0, FULL_CIRCLE_RAD);
  ctx.fillStyle = player.status === "do-not-disturb" ? MAP2D_COLORS.door : MAP2D_COLORS.speaking;
  ctx.fill();
  if (player.handRaised) drawRaisedHand(ctx, screen.x, screen.y, radiusPx, scale);
}
function drawFacing(ctx: CanvasRenderingContext2D, x: number, y: number, radiusPx: number, rotationRad: number, scale: number): void {
  const sin = Math.sin(rotationRad);
  const cos = Math.cos(rotationRad);
  const baseX = x + sin * radiusPx;
  const baseY = y + cos * radiusPx;
  ctx.beginPath();
  ctx.moveTo(baseX + cos * AVATAR_NOTCH_HALF_WIDTH_PX * scale, baseY - sin * AVATAR_NOTCH_HALF_WIDTH_PX * scale);
  ctx.lineTo(x + sin * (radiusPx + AVATAR_NOTCH_LENGTH_PX * scale), y + cos * (radiusPx + AVATAR_NOTCH_LENGTH_PX * scale));
  ctx.lineTo(baseX - cos * AVATAR_NOTCH_HALF_WIDTH_PX * scale, baseY + sin * AVATAR_NOTCH_HALF_WIDTH_PX * scale);
  ctx.closePath();
  ctx.fillStyle = MAP2D_COLORS.text;
  ctx.fill();
}
function drawPlayerRing(ctx: CanvasRenderingContext2D, x: number, y: number, radiusPx: number, color: string, scale: number): void {
  ctx.beginPath();
  ctx.arc(x, y, radiusPx, 0, FULL_CIRCLE_RAD);
  ctx.lineWidth = AVATAR_RING_WIDTH_PX * scale;
  ctx.strokeStyle = color;
  ctx.stroke();
}
