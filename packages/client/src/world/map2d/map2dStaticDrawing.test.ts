import assert from "node:assert/strict";
import test from "node:test";
import type { RoomLayout } from "@gammyverse/shared";
import { drawMap2dStaticDetail } from "./map2dStaticDrawing";
import { MAP2D_DETAIL_PALETTE } from "./map2dStaticDetail";

test("crossing roads merge: every curb is painted before any road surface, so no curb shows inside a junction", () => {
  const fills: string[] = [];
  let fillStyle = "";
  const ctx = new Proxy({} as CanvasRenderingContext2D, {
    get: (_target, key: string) => {
      if (key === "fillStyle") return fillStyle;
      if (key === "fillRect") return () => fills.push(fillStyle);
      if (key === "strokeRect") return () => fills.push("stroke");
      return () => undefined;
    },
    set: (_target, key: string, value) => { if (key === "fillStyle") fillStyle = String(value); return true; },
  });
  const layout = {
    version: 1, props: [], zones: [], walls: [], doors: [], dimensions: { width: 40, depth: 40 },
    roadways: [
      { id: "avenue", x: 0, z: 0, width: 30, depth: 6, kind: "major" },
      { id: "alley", x: 0, z: -6, width: 4, depth: 14, kind: "small" },
    ],
  } as unknown as RoomLayout;
  drawMap2dStaticDetail(ctx, { center: { x: 0, z: 0 }, pxPerM: 10, widthPx: 400, heightPx: 400, dpr: 1 }, layout);
  const surfaces = fills.map((color, index) => color === MAP2D_DETAIL_PALETTE.asphalt ? index : -1).filter(index => index >= 0);
  const curbs = fills.map((color, index) => color !== MAP2D_DETAIL_PALETTE.asphalt ? index : -1).filter(index => index >= 0);
  assert.equal(surfaces.length, 2);
  assert.ok(Math.max(...curbs) < Math.min(...surfaces), "no curb is painted over a road surface");
});
