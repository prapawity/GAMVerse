import assert from "node:assert/strict";
import test from "node:test";
import { abbreviateRoomName } from "../roomLabel";
import { avatarMarkerScale } from "./avatarSpriteGeometry";
import { drawMap2dDynamic } from "./map2dDynamicLayer";
import { drawMap2dRoomLabels, ROOM_LABEL_MIN_SCALE_PX_PER_M } from "./map2dRoomLabels";
import { drawMap2dSimplified } from "./map2dSimplifiedDrawing";
import type { RoomLayoutZone } from "@gammyverse/shared";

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

test("overview room names remain abbreviated, unscaled screen text even for a tiny room", () => {
  const { ctx, calls } = drawingContext();
  const zone = { id: "room", name: "Engineering", x: 10, z: 20, width: 2, depth: 2, kind: "meeting" } as RoomLayoutZone;
  drawMap2dRoomLabels(ctx, { ...projection, pxPerM: Math.max(projection.pxPerM, ROOM_LABEL_MIN_SCALE_PX_PER_M) }, [zone]);
  const text = calls.find((call) => call.method === "fillText");
  assert.ok(text);
  // Public room labels use the compact map abbreviation (b1b4d9ee), not the full name.
  assert.equal(text.args[0], abbreviateRoomName(zone.name));
  assert.equal(text.args[0], "E");
  assert.equal(text.args.length, 3, "room names must not be horizontally compressed to tiny world bounds");
  const rect = calls.find((call) => call.method === "fillRect");
  assert.ok(rect && Number(rect.args[2]) > zone.width);
});
test("room labels stay hidden until the map is zoomed in past the default view", () => {
  const { ctx, calls } = drawingContext();
  const zone = { id: "room", name: "Engineering", x: 10, z: 20, width: 2, depth: 2, kind: "meeting" } as RoomLayoutZone;
  drawMap2dRoomLabels(ctx, { ...projection, pxPerM: ROOM_LABEL_MIN_SCALE_PX_PER_M - 1 }, [zone]);
  assert.equal(calls.filter((call) => call.method === "fillText").length, 0);
});
test("simplified base layer leaves prop drawing to the shared top-down overlay", () => {
  const { ctx, calls } = drawingContext();
  drawMap2dSimplified(ctx, projection, { version: 1, walls: [], doors: [], zones: [], props: [
    { id: "desk", asset: "vx-desk-computer-oak", x: 10, z: 20, width: 4, depth: 2, rotation: Math.PI / 2, collision: true },
  ] });
  assert.equal(calls.some((call) => call.method === "translate" || call.method === "fillRect"), false);
});
test("on a painted map the full room name shows at every zoom, but only when it fits the room", () => {
  const { ctx, calls } = drawingContext();
  const zone = (id: string, name: string, width: number) => ({ id, name, x: 10, z: 20, width, depth: 6, kind: "meeting" }) as RoomLayoutZone;
  const wide = 400 / projection.pxPerM;
  drawMap2dRoomLabels(ctx, projection, [zone("wide", "Engineering", wide), zone("narrow", "Quiet reading room", 0.1), zone("nameless", " ", wide)], true);
  assert.deepEqual(calls.filter((call) => call.method === "fillText").map((call) => call.args[0]), ["Engineering"]);
});
