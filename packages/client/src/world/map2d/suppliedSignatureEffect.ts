import { suppliedMoveStyle } from "../../assets/suppliedMoveStyles";
import type { SignatureEffect, SignaturePoint } from "./originalSignatureEffect";

const TAU_RAD = Math.PI * 2, DURATION_S = 3, CHARGE_S = 0.5, FADE_S = 2.6;
/** Canvas counterparts of the weapon arcs, lightning, spheres and silhouettes in the uploaded actions. */
export function suppliedSignatureEffect(id: string | undefined, elapsedS: number | undefined): SignatureEffect | undefined {
  const style = suppliedMoveStyle(id);
  if (!style || elapsedS === undefined || !Number.isFinite(elapsedS) || elapsedS < 0) return;
  const phaseS = elapsedS % DURATION_S;
  if (phaseS <= CHARGE_S || phaseS >= FADE_S) return;
  const t = (phaseS - CHARGE_S) / (FADE_S - CHARGE_S), spin = t * TAU_RAD;
  const r = 0.48 + style.variant * 0.012, points: SignaturePoint[] = [];
  for (let i = 0; i <= 36; i++) {
    const n = i / 36, a = n * TAU_RAD, x = Math.cos(a), y = Math.sin(a);
    switch (style.kind) {
      case "beam": points.push({ x: (n * 2 - 1) * r * 1.5, y: Math.sin(n * TAU_RAD * 4 + spin) * 0.055 - 0.15 }); break;
      case "orb": points.push({ x: Math.cos(a + spin) * r * Math.sin(n * Math.PI), y: Math.sin(a + spin) * r }); break;
      case "slash": points.push({ x: Math.sin((n - 0.5) * Math.PI * 1.4) * r * 1.5, y: Math.cos((n - 0.5) * Math.PI * 1.4) * -r }); break;
      case "lightning": points.push({ x: (n * 2 - 1) * r, y: (i % 2 ? 0.23 : -0.23) * Math.sin(n * Math.PI) }); break;
      case "shadow": points.push({ x: (n * 2 - 1) * r, y: 0.5 - Math.abs(Math.sin(n * Math.PI * 5)) * r }); break;
      case "burst": points.push({ x: x * r * (i % 2 ? 0.55 : 1.3), y: y * r * (i % 2 ? 0.55 : 1.3) }); break;
      case "petals": points.push({ x: Math.cos(a * 3 + spin) * r * n, y: Math.sin(a * 3 + spin) * r * n }); break;
      case "ice": points.push({ x: Math.round(x * 3) / 3 * r, y: Math.round(y * 3) / 3 * r }); break;
      case "claws": points.push({ x: (Math.floor(n * 3) - 1) * 0.18, y: (n * 3 % 1 - 0.5) * r * 1.8 }); break;
      case "web": points.push({ x: x * r * (i % 3 === 0 ? 0.35 : 1), y: y * r * (i % 3 === 0 ? 0.35 : 1) }); break;
      default: points.push({ x: x * r, y: y * r * (style.kind === "shield" ? 1.2 : 0.45) });
    }
  }
  return { colour: style.colour, alpha: Math.min(0.95, t * 5, (1 - t) * 5), points, sparks: Array.from({ length: 7 }, (_, i) => {
    const a = i / 7 * TAU_RAD + spin;
    return { x: Math.cos(a) * r * 1.3, y: Math.sin(a) * r * 0.7 };
  }) };
}
