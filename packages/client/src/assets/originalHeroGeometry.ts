import type { AvatarBox } from "./heroAvatars";

/** Effect geometry is in metres around its bone, with a different silhouette for each guild. */
export function originalHeroEffectBoxes(guild: number, variant: number, colour: string): AvatarBox[] {
  const boxes: AvatarBox[] = [], r = 0.35 + variant * 0.025;
  const add = (x: number, y: number, z: number, w: number, h: number, d: number) => boxes.push([x, y, z, w, h, d, colour, "fx1"]);
  for (let i = 0; i < 16; i++) {
    const t = i / 15, angle = t * Math.PI * 2;
    switch (guild) {
      case 0: // Five jagged tongues of flame.
        add((i % 5 - 2) * r * 0.35, Math.floor(i / 5) * 0.16, Math.sin(i * 2.4) * 0.06, 0.1, 0.2 * (1 - t * 0.5), 0.1); break;
      case 1: // An ascending wind helix.
        add(Math.cos(angle * 2) * r, t * 0.7 - 0.35, Math.sin(angle * 2) * r, 0.12, 0.05, 0.12); break;
      case 2: // A field of suspended falling stars.
        add((i % 4 - 1.5) * 0.2, 0.6 - Math.floor(i / 4) * 0.3, Math.sin(i * 1.7) * 0.3, 0.045, 0.16, 0.045); break;
      case 3: // Two offset elliptical satellite paths.
        add(Math.cos(angle) * r * 1.5, Math.sin(angle) * r * 0.35, Math.sin(angle) * r, 0.07, 0.07, 0.07); break;
      case 4: // A fan of crystalline pillars.
        add((i % 8 - 3.5) * 0.13, Math.sin(t * Math.PI) * 0.3, Math.floor(i / 8) * 0.12, 0.07, 0.2 + Math.sin(t * Math.PI) * 0.45, 0.07); break;
      case 5: // A breaking cascade.
        add((t * 2 - 1) * r, Math.sin(angle) * 0.2, Math.cos(angle) * 0.15, 0.12, 0.08, 0.12); break;
      case 6: // Alternating gear teeth.
        { const radius = r * (i % 2 ? 0.8 : 1.2); add(Math.cos(angle) * radius, Math.sin(angle) * radius, 0, 0.14, 0.14, 0.16); } break;
      case 7: // Three jagged electrical branches.
        add((i % 2 ? 0.1 : -0.1) + Math.floor(i / 5) * 0.18 - 0.18, (i % 5 - 2) * 0.17, 0.05, 0.06, 0.19, 0.06); break;
      default: // Two feathered wings opening away from the body.
        { const side = i < 8 ? -1 : 1, feather = i % 8; add(side * (0.12 + feather * 0.095), -feather * 0.045, feather * 0.015, 0.07, 0.3 - feather * 0.02, 0.05); } break;
    }
  }
  return boxes;
}
