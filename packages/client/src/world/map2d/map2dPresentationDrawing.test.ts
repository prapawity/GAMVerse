import assert from "node:assert/strict";
import test from "node:test";
import { drawMap2dSimplified } from "./map2dSimplifiedDrawing";

function drawingContext() {
  const calls: { method: string; args: unknown[] }[] = [];
  const ctx = new Proxy({} as CanvasRenderingContext2D, {
    get: (_target, method: string) => (...args: unknown[]) => {
      calls.push({ method, args });
      if (method === "measureText") return { width: String(args[0]).length * 7 };
      return undefined;
    },
    set: () => true,
  });
  return { ctx, calls };
}
const projection = { center: { x: 0, z: 0 }, pxPerM: 1, widthPx: 800, heightPx: 600, dpr: 1 };

test("simplified base layer leaves prop drawing to the shared top-down overlay", () => {
  const { ctx, calls } = drawingContext();
  drawMap2dSimplified(ctx, projection, { version: 1, walls: [], doors: [], zones: [], props: [
    { id: "desk", asset: "vx-desk-computer-oak", x: 10, z: 20, width: 4, depth: 2, rotation: Math.PI / 2, collision: true },
  ] });
  assert.equal(calls.some((call) => call.method === "translate" || call.method === "fillRect"), false);
});
