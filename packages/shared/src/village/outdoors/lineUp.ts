import { MapPen } from "../mapPen.js";
import { CELL_M, type FreeGround } from "./freeGround.js";

type Spot = { asset: string; x: number; end: number };
/** A fence, hedge or bed shorter than this looks as if somebody forgot it. */
export const SHORTEST_LINE_M = 3.5;

/** Puts things side by side from west to east wherever the ground is free. Only lines of at least `least` metres are made. */
export function lineUp(ground: FreeGround, pieces: readonly string[], gap: number, from: number, to: number, z: number, hides?: number, least = 0): void {
  const onCell = (value: number) => Math.ceil(value / CELL_M - 0.01) * CELL_M, options = hides === undefined ? {} : { hides };
  let line: Spot[] = [];
  const finish = () => { if (line.length && line.at(-1)!.end - line[0]!.x + MapPen.size(line[0]!.asset).width / 2 >= least) for (const { asset, x } of line) ground.put(asset, x, z, 0, options); line = []; };
  for (let x = onCell(from), i = 0; x < to; i += 1) {
    const asset = pieces[i % pieces.length]!, { width } = MapPen.size(asset);
    if (x + width > to) break;
    if (ground.fits(asset, x + width / 2, z, 0, options)) line.push({ asset, x: x + width / 2, end: x + width }); else finish();
    x = onCell(x + width + gap);
  }
  finish();
}
