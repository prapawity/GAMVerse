import { originalHeroStyle, ORIGINAL_SIGNATURE_DURATION_S } from "../../assets/originalHeroStyle";
import { suppliedSignatureEffect } from "./suppliedSignatureEffect";

const FULL_CIRCLE_RAD = Math.PI * 2;
const EFFECT_START_S = 0.6;
const EFFECT_END_S = 2.7;
const EFFECT_RADIUS_M = 0.5;
const HERO_EFFECT_HEIGHT_M = 1.15;
const SPARK_RADIUS_M = 0.035;
const STROKE_WIDTH_M = 0.035;

export type SignaturePoint = { x: number; y: number };
export type SignatureEffect = { colour: string; alpha: number; points: readonly SignaturePoint[]; sparks: readonly SignaturePoint[] };

/** Nine silhouettes, following the same charge, bloom and fade timing as the 3D clip. */
export function originalSignatureEffect(id: string | undefined, elapsedS: number | undefined): SignatureEffect | undefined {
  if (id?.startsWith("character-supplied-")) return suppliedSignatureEffect(id, elapsedS);
  const style = originalHeroStyle(id);
  if (!style || elapsedS === undefined || !Number.isFinite(elapsedS) || elapsedS < 0) return;
  const phaseS = elapsedS % ORIGINAL_SIGNATURE_DURATION_S;
  if (phaseS <= EFFECT_START_S || phaseS >= EFFECT_END_S) return;
  const progress = (phaseS - EFFECT_START_S) / (EFFECT_END_S - EFFECT_START_S);
  const alpha = Math.min(progress * 5, (1 - progress) * 5, 0.9);
  const r = EFFECT_RADIUS_M + style.variant * 0.025, spin = progress * FULL_CIRCLE_RAD;
  const points: SignaturePoint[] = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24, a = t * FULL_CIRCLE_RAD + spin;
    // Flame, vortex, crescent, orbit, crystal, wave, gear, pulse and wings.
    switch (style.guild) {
      case 0: points.push({ x: Math.sin(a) * r * (0.4 + t * 0.6), y: -Math.abs(Math.cos(a)) * r - t * 0.25 }); break;
      case 1: points.push({ x: Math.cos(a * 2) * r * t, y: Math.sin(a * 2) * r * t }); break;
      case 2: points.push({ x: Math.cos(a) * r + Math.cos(a) ** 2 * r * 0.5, y: Math.sin(a) * r }); break;
      case 3: points.push({ x: Math.cos(a) * r, y: Math.sin(a) * r * 0.3 }); break;
      case 4: { const n = Math.round(t * 4); points.push({ x: Math.cos(n * Math.PI / 2) * r, y: Math.sin(n * Math.PI / 2) * r }); break; }
      case 5: points.push({ x: (t * 2 - 1) * r, y: Math.sin(t * FULL_CIRCLE_RAD * 2 + spin) * r * 0.3 }); break;
      case 6: { const tooth = i % 2 ? 0.75 : 1; points.push({ x: Math.cos(a) * r * tooth, y: Math.sin(a) * r * tooth }); break; }
      case 7: points.push({ x: (t * 2 - 1) * r, y: Math.sin(t * FULL_CIRCLE_RAD * 3) * r * Math.sin(Math.PI * t) }); break;
      default: points.push({ x: (t * 2 - 1) * r, y: -Math.abs(Math.sin(t * FULL_CIRCLE_RAD)) * r }); break;
    }
  }
  return { colour: style.colour, alpha, points, sparks: Array.from({ length: 5 }, (_, i) => {
    const a = i * FULL_CIRCLE_RAD / 5 + spin + style.variant * 0.15;
    return { x: Math.cos(a) * r * 1.4, y: Math.sin(a) * r * 0.7 - progress * 0.2 };
  }) };
}

/** A bounded canvas path and five sparks. No offscreen textures or per-hero caches. */
export function drawOriginalSignatureEffect(ctx: CanvasRenderingContext2D, id: string | undefined, elapsedS: number | undefined, x: number, feetY: number, pxPerM: number): boolean {
  const effect = originalSignatureEffect(id, elapsedS);
  if (!effect) return false;
  const y = feetY - HERO_EFFECT_HEIGHT_M * pxPerM;
  ctx.save();
  ctx.globalAlpha = effect.alpha;
  ctx.strokeStyle = effect.colour;
  ctx.fillStyle = effect.colour;
  ctx.lineWidth = Math.max(1, STROKE_WIDTH_M * pxPerM);
  ctx.beginPath();
  effect.points.forEach((point, i) => {
    const px = x + point.x * pxPerM, py = y + point.y * pxPerM;
    if (!i) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.stroke();
  const size = Math.max(1, SPARK_RADIUS_M * pxPerM);
  for (const point of effect.sparks) ctx.fillRect(x + point.x * pxPerM - size / 2, y + point.y * pxPerM - size / 2, size, size);
  ctx.restore();
  return true;
}
