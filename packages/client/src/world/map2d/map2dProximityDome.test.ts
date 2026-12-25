import assert from "node:assert/strict";
import test from "node:test";
import { drawMap2dProximityDomes } from "./map2dProximityDome";

test("voice rings are drawn as lines only, the local group on top", () => {
  const arcs: number[][] = [], colours: unknown[] = [], used = new Set<string>();
  const context = new Proxy({} as CanvasRenderingContext2D, {
    get: (_target, key) => (...args: number[]) => { used.add(String(key)); if (key === "arc") arcs.push(args.slice(0, 3)); },
    set: (_target, key, value) => { if (key === "strokeStyle") colours.push(value); return true; },
  });
  drawMap2dProximityDomes(context, { center: { x: 0, z: 0 }, pxPerM: 10, widthPx: 800, heightPx: 600, dpr: 1 }, [
    { key: "own", own: true, shape: { x: 2, z: -1, radius: 4 } },
    { key: "remote", own: false, shape: { x: -2, z: 1, radius: 3 } },
  ]);
  assert.deepEqual(arcs, [[380, 310, 30], [420, 290, 40]]);
  assert.equal(new Set(colours).size, 2, "other groups are fainter");
  assert.equal(used.has("fill"), false, "the area keeps its colours");
});
