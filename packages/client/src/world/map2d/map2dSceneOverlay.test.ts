import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import type { RoomLayout } from "@gammyverse/shared";
import type { Map2dSceneActor } from "./map2dDynamicLayer";
import type { Map2dProjection } from "./map2dProjection";
import { drawMap2dSceneOverlay } from "./map2dSceneOverlay";

const realDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
beforeEach(() => Object.defineProperty(globalThis, "document", { configurable: true, value: { createElement: () => ({ width: 0, height: 0, getContext: () => ({ createImageData: (width: number, height: number) => ({ data: new Uint8ClampedArray(width * height * 4) }), putImageData() {} }) }) } }));
afterEach(() => { if (realDocument) Object.defineProperty(globalThis, "document", realDocument); else Reflect.deleteProperty(globalThis, "document"); });

const view: Map2dProjection = { center: { x: 0, z: 0 }, pxPerM: 48, widthPx: 960, heightPx: 720, dpr: 1 };
/** The names of the canvas calls in order; only a door leaf uses `lineTo`. */
function recorder() {
  const calls: string[] = [];
  const ctx = new Proxy({} as CanvasRenderingContext2D, { get: (_target, method: string) => () => { calls.push(method); }, set: () => true });
  return { ctx, calls };
}

test("somebody who walks through an open side door is in front of the leaf, and behind it when it is closed", () => {
  const layout: RoomLayout = {
    version: 1, props: [], zones: [], walls: [{ id: "wall", axis: "vertical", x: 0, z: 0, length: 8, thickness: 0.2, height: 2.6 }], doors: [{ id: "door", wallId: "wall", offset: 0, width: 1.2 }],
  };
  const { ctx, calls } = recorder(), person: Map2dSceneActor = { x: 0, z: 0.05, local: true, draw: () => { calls.push("person"); } };
  const inFront = (nowMs: number) => { calls.length = 0; drawMap2dSceneOverlay(ctx, view, [], layout, [person], nowMs); return calls.indexOf("person") > calls.lastIndexOf("lineTo"); };
  assert.equal(inFront(0), false, "the closed leaf fills the doorway and covers whoever is not through it");
  for (let nowMs = 100; nowMs < 2000; nowMs += 100) inFront(nowMs);
  assert.equal(inFront(2000), true);
  assert.ok(calls.includes("lineTo"), "the open leaf is still drawn");
});
