import { originalHeroEffectBoxes } from "./originalHeroGeometry";
import { ORIGINAL_SIGNATURE_COLOURS } from "./originalHeroStyle";
import { ORIGINAL_HERO_GUILDS } from "@gammyverse/shared";
import { move, turn, HERO_DANCE_S, FX_HIDDEN_SCALE, type HeroMove, type AvatarBox } from "./heroAvatars";

/** Original three-second flourishes. Effects return to hidden and limbs return to rest each loop. */
export function originalHeroMoves(): Record<string, HeroMove> {
  return Object.fromEntries(ORIGINAL_HERO_GUILDS.flatMap(([, members], theme) => Object.keys(members).map((id, variant) => {
    const colour = ORIGINAL_SIGNATURE_COLOURS[theme]!, radius = 0.35 + variant * 0.025;
    const boxes = originalHeroEffectBoxes(theme, variant, colour);
    const axis = theme % 3, lift = 0.65 + variant * 0.035, reach = 0.25 + theme * 0.045;
    const fx = { fx1: { pivot: [0, 1.15, reach] as const, boxes }, fx2: {
      pivot: [0, 0.15, 0] as const,
      boxes: [[0, 0, 0, 0.65, 0.035, 0.65, colour, "fx2"]] as AvatarBox[],
    } };
    const rest = FX_HIDDEN_SCALE;
    const pose = [
      [-1.8, -0.8, 0.2], [-0.6, -2.4, -0.5], [-2.7, -2.5, 0.15], [-1.3, -0.2, 0.65], [-1.9, -1.9, 0.05], [-0.7, -0.7, -0.3], [-1.2, -2.8, 0.4], [-2.5, -0.4, -0.4], [-0.2, -0.2, -0.15],
    ][theme]!;
    const dance = () => [
      turn("armL", [[0, 0], [0.4, -0.7 - variant * 0.045, -0.2], [1.1, pose[0]! - variant * 0.02, -0.4 - theme * 0.05], [1.8, -0.6, 0.2], [HERO_DANCE_S, 0]]),
      turn("armR", [[0, 0], [0.45, -0.5, 0.2], [1.15, pose[1]! + variant * 0.02, 0.4], [2.1, -0.9 - variant * 0.04], [HERO_DANCE_S, 0]]),
      turn("body", [[0, 0], [0.5, 0.1, -0.15], [1.35, pose[2]!, (variant % 2 ? -1 : 1) * (0.3 + theme * 0.05)], [2.4, 0.05, 0.1], [HERO_DANCE_S, 0]]),
      turn("legL", [[0, 0], [0.7, variant % 2 ? -0.4 : 0.15], [1.5, -0.2], [HERO_DANCE_S, 0]]),
      turn("legR", [[0, 0], [0.7, variant % 2 ? 0.15 : -0.4], [1.5, 0.15], [HERO_DANCE_S, 0]]),
      move("fx1", "scale", [[0, rest, rest, rest], [0.6, rest, rest, rest], [1.2, 1, 1, 1], [2, 1.25, 1.25, 1.25], [2.7, rest, rest, rest], [HERO_DANCE_S, rest, rest, rest]]),
      move("fx1", "position", [[0, 0, 1.15, reach], [0.7, 0, 1.15, reach], [1.5, axis === 0 ? reach : 0, 1.15 + lift * 0.3, axis === 1 ? reach + 0.3 : reach], [2.5, axis === 2 ? -reach : 0, 1.15 + lift, reach], [HERO_DANCE_S, 0, 1.15, reach]]),
      turn("fx1", [[0, 0], [1, theme * 0.15, variant * 0.15], [2, theme * 0.15 + 1, variant * 0.15 + 1.5], [HERO_DANCE_S, 0]]),
      move("fx2", "scale", [[0, rest, rest, rest], [0.8, rest, rest, rest], [1.4, 1, 1, 1], [2.3, 2, 1, 2], [2.8, rest, rest, rest], [HERO_DANCE_S, rest, rest, rest]]),
    ];
    return [id, { fx, dance }];
  })));
}
