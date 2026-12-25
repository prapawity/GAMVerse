/** Repeatable choices: the same seed always gives the same village. */
export type SeededPick = { number(): number; from<T>(items: readonly T[]): T; chance(share: number): boolean; between(low: number, high: number): number; shuffled<T>(items: readonly T[]): T[] };

export function seededPick(seed: number): SeededPick {
  let state = (seed >>> 0) || 1;
  const number = () => { state = (state + 0x6d2b79f5) >>> 0; let t = state; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296; };
  return {
    number,
    from: (items) => items[Math.floor(number() * items.length)]!,
    chance: (share) => number() < share,
    between: (low, high) => low + (high - low) * number(),
    shuffled: (items) => { const list = [...items]; for (let i = list.length - 1; i > 0; i -= 1) { const j = Math.floor(number() * (i + 1)); [list[i], list[j]] = [list[j]!, list[i]!]; } return list; },
  };
}
