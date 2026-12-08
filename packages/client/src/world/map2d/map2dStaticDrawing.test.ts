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

test("compact civic lots show the garden and four aircraft stands and a football pitch in 2D", async () => {
  const { generateCampusMap, campusCivicDesign, AIRFIELD_PAD_RADIUS_M } = await import("@gammyverse/shared");
  const { drawMap2dCivicLots } = await import("./map2dCivicLots");
  const { createShipCivicLots } = await import("../shipCivicLots");
  const { layout } = generateCampusMap({ totalPeople: 50, peoplePerTeam: 10, teamCount: 5 });
  const design = campusCivicDesign(layout)!;
  const arcs: Array<{x: number; y: number; radius: number}> = [];
  const ctx = new Proxy({} as CanvasRenderingContext2D, { get: (_target, key) => key === "arc" ? (x: number, y: number, radius: number) => arcs.push({x, y, radius}) : () => undefined, set: () => true });
  const p = { center: { x: 0, z: 0 }, pxPerM: 2, widthPx: 800, heightPx: 800, dpr: 1 };
  drawMap2dCivicLots(ctx, p, layout);
  assert.equal(arcs.length, 5);
  assert.equal(arcs[0]!.x, p.widthPx / 2 + design.football.x * p.pxPerM);
  for (const [index, pad] of design.pads.entries()) {
    assert.equal(arcs[index + 1]!.x, p.widthPx / 2 + pad.x * p.pxPerM);
    assert.equal(arcs[index + 1]!.radius, AIRFIELD_PAD_RADIUS_M * p.pxPerM);
    assert.equal(arcs[index + 1]!.y, p.heightPx / 2 + pad.z * p.pxPerM);
  }
  const scene = createShipCivicLots(layout, layout.dimensions!)!;
  const rings = scene.children[1]!.children.filter(child => (child as { geometry?: { type: string } }).geometry?.type === "RingGeometry");
  assert.equal(rings.length, design.pads.length);
  assert.deepEqual(rings.map(ring => ({ x: ring.position.x + design.airfield.x, z: ring.position.z })), design.pads);
});

test("the running loop and car park match the 3D civic layout", async () => {
  const { generateCampusMap, campusCivicDesign, CIVIC_TRACK_WIDTH_M } = await import("@gammyverse/shared");
  const { drawMap2dCivicLots } = await import("./map2dCivicLots");
  const { createShipCivicLots } = await import("../shipCivicLots");
  const { layout } = generateCampusMap({ totalPeople: 50, peoplePerTeam: 10, teamCount: 5 });
  const design = campusCivicDesign(layout)!;
  const fills: string[] = [];
  let color = "";
  const ctx = new Proxy({} as CanvasRenderingContext2D, {
    get: (_target, key) => key === "fillRect" ? () => fills.push(color) : () => undefined,
    set: (_target, key, value) => { if (key === "fillStyle") color = String(value); return true; },
  });
  drawMap2dCivicLots(ctx, { center: { x: 0, z: 0 }, pxPerM: 2, widthPx: 800, heightPx: 800, dpr: 1 }, layout);
  assert.equal(fills.filter(value => value === "#a9564d").length, 4);
  assert.equal(fills.filter(value => value === "#53636a").length, 1);
  const scene = createShipCivicLots(layout, layout.dimensions!)!;
  assert.equal(scene.children.length, 5);
  const track = scene.children[4]!;
  assert.equal(track.position.x, design.track.x);
  assert.equal(track.children.length, 8);
  assert.equal(track.children[0]!.position.z, -(design.track.depth - CIVIC_TRACK_WIDTH_M) / 2);
});

test("detail tiles skip rooms and roads beyond their visible bounds", async () => {
  const { map2dStaticFootprintVisible } = await import("./map2dStaticDrawing");
  const projection = { center: { x: 0, z: 0 }, pxPerM: 10, widthPx: 100, heightPx: 100, dpr: 1 };
  assert.equal(map2dStaticFootprintVisible(projection, { x: 0, z: 0, width: 4, depth: 4 }), true);
  assert.equal(map2dStaticFootprintVisible(projection, { x: 50, z: 0, width: 4, depth: 4 }), false);
  assert.equal(map2dStaticFootprintVisible(projection, { x: 25, z: 0, width: 50, depth: 4 }), true);
});
