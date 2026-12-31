import type { AvatarBox } from "./heroAvatars";
import { suppliedMoveStyle } from "./suppliedMoveStyles";

/** Effects are separate bones so they can charge, extend and disappear with the supplied action. */
export function suppliedMoveGeometry(id: string): AvatarBox[] {
  const style = suppliedMoveStyle(id);
  if (!style) return [];
  const { kind, colour, second } = style, boxes: AvatarBox[] = [];
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, c = colour) => boxes.push([x, y, z, w, h, d, c, "fx1"]);
  const circle = (count: number, radius: number, depth: number, offset = 0) => {
    for (let i = 0; i < count; i++) {
      const a = i / count * Math.PI * 2;
      box(Math.cos(a) * radius, Math.sin(a) * radius, depth + offset * Math.sin(a * 3), 0.07, 0.07, 0.07, i % 3 ? colour : second);
    }
  };
  switch (kind) {
    case "beam": for (let i = 0; i < 15; i++) { const s = 0.2 + i * 0.012; box(Math.sin(i) * 0.02, Math.cos(i) * 0.02, i * 0.09, s, s, 0.14, i % 4 ? colour : second); } break;
    case "orb": circle(24, 0.27, 0); circle(18, 0.19, 0.18); circle(18, 0.19, -0.18); box(0, 0, 0, 0.3, 0.3, 0.3, second); break;
    case "slash": for (let i = 0; i < 24; i++) { const a = (i / 23 - 0.5) * Math.PI * 1.4; box(Math.sin(a) * 0.85, Math.cos(a) * 0.85 - 0.4, i * 0.012, 0.12, 0.1, 0.06, i % 5 ? colour : second); } break;
    case "lightning": for (let ray = 0; ray < 5; ray++) for (let i = 0; i < 8; i++) { const a = ray * Math.PI * 2 / 5; const r = i * 0.085; box(Math.cos(a) * r + (i % 2 ? 0.07 : -0.07), Math.sin(a) * r, i * 0.05, 0.08, 0.08, 0.08, i % 2 ? colour : second); } break;
    case "shield": circle(28, 0.57, 0); circle(20, 0.34, 0); for (const x of [-0.3, 0, 0.3]) box(x, 0, 0, 0.09, 0.85, 0.04, second); break;
    case "shadow": for (let n = 0; n < 5; n++) { const x = (n - 2) * 0.3; box(x, -0.1, 0, 0.18, 0.4 + n % 2 * 0.2, 0.12); box(x, 0.25 + n % 2 * 0.2, 0, 0.2, 0.18, 0.12); } break;
    case "burst": for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; box(Math.cos(a) * 0.48, Math.sin(a) * 0.48, Math.sin(a * 3) * 0.22, 0.12, 0.15, 0.12, i % 4 ? colour : second); } break;
    case "petals": for (let i = 0; i < 32; i++) { const a = i * 2.4; box(Math.cos(a) * (0.25 + i / 60), Math.sin(a) * (0.25 + i / 60), Math.sin(i) * 0.22, 0.1, 0.045, 0.08, i % 3 ? colour : second); } break;
    case "ice": for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; box(Math.cos(a) * 0.52, Math.sin(a) * 0.4, 0.06, 0.14, 0.45, 0.1, i % 2 ? colour : second); } break;
    case "web": circle(24, 0.58, 0); circle(24, 0.35, 0); for (let n = 0; n < 8; n++) for (let i = 0; i < 6; i++) { const a = n * Math.PI / 4; box(Math.cos(a) * i * 0.1, Math.sin(a) * i * 0.1, 0, 0.04, 0.04, 0.04); } break;
    case "claws": for (const x of [-0.18, 0, 0.18]) box(x, 0, 0.2, 0.04, 0.65, 0.05); break;
    default: circle(32, 0.58, 0); circle(24, 0.34, 0.07);
  }
  return boxes;
}
