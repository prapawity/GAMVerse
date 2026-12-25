import { GROUND_LIMITS } from "../mapLimits.js";

/** A rectangle of a floor; a round floor is a stack of thin ones. `layer` counts the floors from the lowest. */
export type GroundPiece = { layer: number; west: number; east: number; north: number; south: number };
/** A stretch of one row and what lies there. The runs of a row reach from -Infinity to Infinity without a gap. */
export type GroundRun<View> = { west: number; east: number; view: View };

/** What the ground of one map may still cost. All work stops when nothing is left, so no map can hold up the server. */
export type GroundBudget = { steps: number; blockers: number };
export const groundBudget = (): GroundBudget => ({ ...GROUND_LIMITS });
export const isSpent = ({ steps, blockers }: GroundBudget): boolean => steps < 0 || blockers < 0;
/** Making and sorting a piece takes about as long as this many steps. */
export const STEPS_PER_PIECE = 8;

type Edge<Piece> = { at: number; piece: Piece };

/**
 * Goes over the floors of a map from north to south. A row reaches to the next line on which any floor starts or ends, so
 * the time depends on the number of floors and not on their size. `look` sees everything that lies on one place, lowest
 * first; places with the same view become one run. The last row is the empty ground south of all floors.
 */
export function groundRows<Piece extends GroundPiece, View>(
  pieces: readonly Piece[], budget: GroundBudget, look: (stack: readonly Piece[]) => View, visit: (north: number, south: number, runs: readonly GroundRun<View>[]) => void,
): void {
  const starting = new Map<number, Edge<Piece>[]>(), lines = new Set<number>(), nothing = look([]);
  for (const piece of pieces) {
    const edges = [{ at: piece.west, piece }, { at: piece.east, piece }], others = starting.get(piece.north);
    if (others) others.push(...edges); else starting.set(piece.north, edges);
    lines.add(piece.north).add(piece.south);
  }
  let edges: Edge<Piece>[] = [];
  const rows = Float64Array.from(lines).sort();
  for (let i = 0; i < rows.length; i += 1) {
    const north = rows[i]!, runs: GroundRun<View>[] = [{ west: -Infinity, east: Infinity, view: nothing }], stack: Piece[] = [];
    edges = edges.filter(({ piece }) => piece.south > north).concat(starting.get(north) ?? []).sort((a, b) => a.at - b.at);
    budget.steps -= 1;
    for (let e = 0; e < edges.length;) {
      const { at } = edges[e]!;
      for (; edges[e]?.at === at; e += 1) {
        budget.steps -= 1 + stack.length;
        if (isSpent(budget)) return;
        const { piece } = edges[e]!, ends = stack.indexOf(piece);
        if (ends >= 0) { stack.splice(ends, 1); continue; }
        let place = stack.length;
        while (place > 0 && stack[place - 1]!.layer > piece.layer) place -= 1;
        stack.splice(place, 0, piece);
      }
      const view = look(stack), last = runs.at(-1)!;
      if (view === last.view) continue;
      last.east = at;
      runs.push({ west: at, east: Infinity, view });
    }
    visit(north, rows[i + 1] ?? Infinity, runs);
    if (isSpent(budget)) return;
  }
}
