import assert from "node:assert/strict";
import test from "node:test";
import type { GroundJob } from "../surfaces/groundJobs";
import { Map2dGround, overviewPxPerM } from "./map2dGround";

test("the small picture of the ground is sharp enough for the whole map on one screen, and never too large", () => {
  assert.equal(overviewPxPerM(60, 40), 8);
  assert.ok(overviewPxPerM(200, 120) > 7, "it is enlarged less than twice where the sharp pictures begin");
  for (const [width, depth] of [[60, 40], [110, 102], [200, 120], [250, 250], [400, 300]] as const) assert.ok(overviewPxPerM(width, depth) ** 2 * width * depth <= 1_200_001, `${width} × ${depth} m`);
});

test("the sharp pictures on the screen are painted before the small one of the whole map", () => {
  const jobs: { id: number; job: GroundJob }[] = [];
  type PaintingThread = { onmessage?: (event: { data: { id: number; picture: Uint8ClampedArray } }) => void };
  let worker: PaintingThread = {};
  const world = globalThis as { Worker?: unknown; document?: unknown }, before = { Worker: world.Worker, document: world.document };
  world.Worker = class implements PaintingThread { onmessage?: PaintingThread["onmessage"]; constructor() { worker = this; } postMessage(message: { id?: number; job?: GroundJob }) { if (message.job) jobs.push({ id: message.id!, job: message.job }); } };
  world.document = { createElement: () => ({ width: 0, height: 0, getContext: () => null }) };
  const ctx = new Proxy({} as CanvasRenderingContext2D, { get: () => () => undefined, set: () => true }), layout = { dimensions: { width: 200, depth: 120 }, ground: { look: "grass" as const }, floors: [], walls: [], doors: [] };
  const view = (pxPerM: number) => ({ center: { x: 0, z: 0 }, pxPerM, widthPx: 1280, heightPx: 720, dpr: 1 });
  const kinds = (pxPerM: number) => {
    const ground = new Map2dGround(), first = jobs.length;
    for (let done = first, frames = 0; ground.draw(ctx, view(pxPerM), layout) && frames < 100; frames += 1)
      for (; done < jobs.length; done += 1) worker.onmessage!({ data: { id: jobs[done]!.id, picture: new Uint8ClampedArray(0) } });
    return jobs.slice(first).map(({ job }) => job.kind);
  };
  try {
    const near = kinds(96);
    assert.ok(near.length > 2 && near.indexOf("overview") === near.length - 1, near.join(" "));
    assert.deepEqual(kinds(8), ["overview"]);
  } finally { Object.assign(world, before); }
});
