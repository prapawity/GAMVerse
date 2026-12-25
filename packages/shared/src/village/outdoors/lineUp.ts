import { MapPen } from "../mapPen.js";
import { CELL_M, type FreeGround } from "./freeGround.js";

/** Puts things side by side from west to east wherever the ground is free. */
export function lineUp(ground: FreeGround, pieces: readonly string[], gap: number, from: number, to: number, z: number, hides?: number): void {
  const onCell = (value: number) => Math.ceil(value / CELL_M - 0.01) * CELL_M;
  for (let x = onCell(from), i = 0; x < to; i += 1) {
    const asset = pieces[i % pieces.length]!, { width } = MapPen.size(asset);
    if (x + width > to) return;
    ground.put(asset, x + width / 2, z, 0, hides === undefined ? {} : { hides }); x = onCell(x + width + gap);
  }
}
