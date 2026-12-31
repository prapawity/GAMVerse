import { SUPPLIED_ACTIONS } from "@gammyverse/shared";
import { move, turn, HERO_DANCE_S, FX_HIDDEN_SCALE, type HeroMove } from "./heroAvatars";
import { suppliedMoveGeometry } from "./suppliedMoveGeometry";
import { suppliedMoveStyle } from "./suppliedMoveStyles";

/** Wind-up, signature gesture, release and recovery sampled from the uploaded action references. */
export function suppliedHeroMoves(): Record<string, HeroMove> {
  return Object.fromEntries(Object.keys(SUPPLIED_ACTIONS).map(id => {
    const style = suppliedMoveStyle(id)!;
    const { kind, variant, pose } = style;
    const claps = ["character-supplied-05-09", "character-supplied-10-05"].includes(id);
    const snap = id === "character-supplied-10-10";
    const bow = id === "character-supplied-03-05" || id === "character-supplied-09-08";
    const twoHands = claps || ["orb", "shield", "ring", "web"].includes(kind);
    const strike = kind === "burst" || kind === "claws";
    const sweep = kind === "slash" || kind === "petals";
    const high = kind === "lightning" || kind === "ice";
    const front = twoHands ? 0.55 : 0.35;
    const effectY = kind === "shadow" ? 0.5 : 1.15;
    const aim = strike ? 0.15 : sweep ? -0.4 : 0;
    const rest = FX_HIDDEN_SCALE;
    const wind = 0.32 + variant * 0.018, release = 0.95 + pose * 0.055;
    const boxes = suppliedMoveGeometry(id);
    return [id, {
      fx: { fx1: { pivot: [0, effectY, front], boxes } },
      dance: () => [
        turn("armR", [[0, 0], [wind, claps ? -1.2 : strike ? 0.7 : -0.9, claps ? -1 : -0.4], [release, snap ? -2.2 : high ? -2.8 : -1.55, bow ? -0.7 : aim], [1.9, snap ? -2 : sweep ? -2.1 : -1.4, sweep ? 1.2 : 0], [HERO_DANCE_S, 0]]),
        turn("armL", [[0, 0], [wind, twoHands ? -1.1 : -0.2, claps ? 1 : 0.4], [release, twoHands || bow ? -1.55 : -0.35 - pose * 0.15, bow ? 0.7 : twoHands ? 0 : 0.3], [1.9, twoHands ? -1.4 : -0.15, sweep ? -0.8 : 0], [HERO_DANCE_S, 0]]),
        turn("body", [[0, 0], [wind, strike ? 0.2 : -0.08, -0.18 - variant * 0.012], [release, strike ? 0.3 : 0.04, sweep ? 0.7 : 0.1], [2.2, 0, sweep ? 1.4 : 0], [HERO_DANCE_S, 0]]),
        turn("legL", [[0, 0], [wind, -0.25], [release, strike ? -0.5 : -0.12], [2, 0.05], [HERO_DANCE_S, 0]]),
        turn("legR", [[0, 0], [wind, 0.18], [release, strike ? 0.3 : 0.1], [2, -0.05], [HERO_DANCE_S, 0]]),
        move("fx1", "scale", [[0, rest, rest, rest], [0.5, rest, rest, rest], [release, 0.65, 0.65, 0.65], [1.75, 1.15, 1.15, 1.15], [2.6, rest, rest, rest], [HERO_DANCE_S, rest, rest, rest]]),
        move("fx1", "position", [[0, 0, effectY, front], [0.5, 0, effectY, front], [release, 0, effectY, front], [1.85, 0, effectY + (high ? 0.4 : 0), front + (kind === "beam" ? 0.55 : 0.12)], [HERO_DANCE_S, 0, effectY, front]]),
        turn("fx1", [[0, 0], [release, 0, -0.2], [2.1, kind === "orb" ? 1.1 : 0, sweep || kind === "ring" ? 1.8 : 0.2], [HERO_DANCE_S, 0]]),
      ],
    } satisfies HeroMove];
  }));
}
