import assert from "node:assert/strict";
import test from "node:test";
import { planGround } from "@gammyverse/shared";
import { paintGroundJob, type GroundJob } from "../surfaces/groundJobs";
import { SURROUNDINGS_M } from "./groundBeyond";
import { Map2dGround, overviewPxPerM } from "./map2dGround";

test("the small picture of the ground is sharp enough for the whole map on one screen, and never too large", () => {
  assert.equal(overviewPxPerM(60, 40), 8);
  assert.ok(overviewPxPerM(120 + 2 * SURROUNDINGS_M, 130 + 2 * SURROUNDINGS_M) > 7, "the village is enlarged less than twice where the sharp pictures begin");
  for (const [width, depth] of [[60, 40], [110, 102], [200, 210], [250, 250], [480, 380]] as const) assert.ok(overviewPxPerM(width, depth) ** 2 * width * depth <= 2_200_001, `${width} × ${depth} m`);
});

test("the sharp pictures on the screen are painted before the small one of the whole map", () => {
  const jobs: { id: number; job: GroundJob }[] = [];
  type PaintingThread = { onmessage?: (event: { data: { id: number; picture: Uint8ClampedArray } }) => void; onerror?: () => void };
  let worker: PaintingThread = {};
  const world = globalThis as { Worker?: unknown; document?: unknown }, before = { Worker: world.Worker, document: world.document };
  world.Worker = class implements PaintingThread { onmessage?: PaintingThread["onmessage"]; constructor() { worker = this; } postMessage(message: { id?: number; job?: GroundJob }) { if (message.job) jobs.push({ id: message.id!, job: message.job }); } terminate() {} };
  world.document = { createElement: () => ({ width: 0, height: 0, getContext: () => null }) };
  const ctx = new Proxy({} as CanvasRenderingContext2D, { get: () => () => undefined, set: () => true }), layout = { dimensions: { width: 200, depth: 120 }, ground: { look: "grass" as const }, floors: [], walls: [], doors: [] };
  const view = (pxPerM: number) => ({ center: { x: 0, z: 0 }, pxPerM, widthPx: 1280, heightPx: 720, dpr: 1 });
  const ordered = (pxPerM: number) => {
    const ground = new Map2dGround(), first = jobs.length;
    for (let done = first, frames = 0; ground.draw(ctx, view(pxPerM), layout) && frames < 100; frames += 1)
      for (; done < jobs.length; done += 1) worker.onmessage!({ data: { id: jobs[done]!.id, picture: new Uint8ClampedArray(0) } });
    return jobs.slice(first).map(({ job }) => job);
  };
  try {
    const kinds = ordered(96).map((job) => job.kind), small = kinds.indexOf("overview");
    assert.ok(small > 2 && kinds.slice(small).every((kind) => kind === "overview"), kinds.join(" "));
    const strips = ordered(8).map((job) => (job.kind === "overview" ? job.rows! : assert.fail("zoomed out the small picture is enough")));
    assert.ok(strips.length > 20 && strips.every(([from], i) => from === (strips[i - 1]?.[1] ?? 0)), "one strip after the other");
    const depthM = 120 + 2 * SURROUNDINGS_M, size = overviewPxPerM(200 + 2 * SURROUNDINGS_M, depthM);
    assert.equal(strips.at(-1)![1], Math.round(depthM * size), "down to the last row");
  } finally {
    // The page has one painting thread for good. From here on it is as if it had failed.
    worker.onerror?.();
    Object.assign(world, before);
  }
});

test("the strips of the small picture together are the same picture as in one go, also across a hill", () => {
  const plan = planGround({ dimensions: { width: 20, depth: 16 }, ground: { look: "grass" }, walls: [], doors: [], floors: [{ id: "hill", x: 2, z: 1, width: 8, depth: 6, look: "grass", rise: 1 }, { id: "pond", x: -6, z: -4, width: 5, depth: 4, look: "water" }] });
  const whole = paintGroundJob(plan, "map", { kind: "overview", pxPerM: 8 }), strips = Array.from({ length: 8 }, (_, i) => [...paintGroundJob(plan, "map", { kind: "overview", pxPerM: 8, rows: [i * 16, (i + 1) * 16] })]).flat();
  assert.deepEqual(strips, [...whole]);
});

test("without a second thread the small picture is painted over several frames", () => {
  const world = globalThis as { Worker?: unknown; document?: unknown }, before = { Worker: world.Worker, document: world.document }, now = performance.now;
  let clock = 0, strips = 0;
  Object.assign(world, { Worker: undefined, document: { createElement: () => ({ width: 0, height: 0, getContext: () => { strips += 1; clock += 4; return null; } }) } });
  performance.now = () => clock;
  const ctx = new Proxy({} as CanvasRenderingContext2D, { get: () => () => undefined, set: () => true }), layout = { dimensions: { width: 60, depth: 40 }, ground: { look: "grass" as const }, floors: [], walls: [], doors: [] };
  try {
    const ground = new Map2dGround();
    let frames = 0;
    for (let pending = true; pending && frames < 100; frames += 1) {
      const painted = strips;
      pending = ground.draw(ctx, { center: { x: 0, z: 0 }, pxPerM: 8, widthPx: 480, heightPx: 320, dpr: 1 }, layout);
      assert.ok(strips - painted <= 2, `${strips - painted} strips of 4 ms in one frame`);
    }
    assert.ok(frames >= 4 && frames < 100, `${frames} frames`);
  } finally { performance.now = now; Object.assign(world, before); }
});
