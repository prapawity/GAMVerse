import assert from "node:assert/strict";
import test from "node:test";
import type * as THREE from "three";
import { GROUND_TILE_M, paintGroundOverview, paintGroundTile, planGround, type RoomLayout } from "@gammyverse/shared";
import { paintGroundJob, type GroundDelivery, type GroundJob, type GroundOrder } from "./groundJobs";
import { GroundPictures } from "./groundPictures";
import { MapGround3d } from "./mapGround3d";
import { PaintingQueue } from "./paintingQueue";

/** The painting thread with the real queue, which paints one picture whenever the test gives it a turn. */
class FakeWorker {
  static current: FakeWorker;
  orders: GroundJob[] = [];
  painted: GroundDelivery[] = [];
  onmessage: (event: { data: GroundDelivery }) => void = () => undefined;
  private turns = 0;
  private readonly queue = new PaintingQueue((data) => { this.painted.push(data); this.onmessage({ data }); }, () => { this.turns += 1; });
  constructor() { FakeWorker.current = this; }
  postMessage(message: GroundOrder) { if ("job" in message) this.orders.push(message.job); this.queue.take(message); }
  terminate() {}
  paintAll() { while (this.turns > 0) { this.turns -= 1; this.queue.turn(); } }
}
Object.assign(globalThis, { Worker: FakeWorker });

const map = (sideM: number): RoomLayout => ({ version: 1, props: [], zones: [], walls: [], doors: [], ground: { look: "grass" }, dimensions: { width: sideM, depth: sideM }, floors: [{ id: "path", x: 0, z: 0, width: 8, depth: 4, look: "sand" }] }) as unknown as RoomLayout;
const tile = (column: number, row = 0): GroundJob => ({ kind: "tile", column, row });

test("a picture has red, green, blue and full opacity in this order", () => {
  const plan = planGround(map(40)), pixels = paintGroundTile(plan, 2, 2), picture = paintGroundJob(plan, "above", tile(2, 2));
  const at = pixels.findIndex((colour) => (colour >> 16) - (colour & 255) > 40), colour = pixels[at]!;
  assert.ok(at >= 0, "sand is more red than blue");
  assert.deepEqual([...picture.subarray(at * 4, at * 4 + 4)], [colour >> 16, (colour >> 8) & 255, colour & 255, 255]);
});

test("after quick changes only pictures of the last map are painted, and none for a view that is closed", () => {
  const pictures = new GroundPictures("above"), closed = new GroundPictures("above"), arrived: string[] = [];
  closed.show(map(40));
  closed.order(tile(0), () => arrived.push("closed"));
  for (const edit of ["first", "second", "third"]) {
    pictures.show(map(40));
    for (let column = 0; column < 3; column += 1) pictures.order(tile(column), () => arrived.push(edit));
  }
  closed.dispose();
  FakeWorker.current.paintAll();
  assert.deepEqual(arrived, ["third", "third", "third"]);
  assert.equal(FakeWorker.current.painted.length, 3, "nothing is painted in vain");
  assert.ok(pictures.mayOrder);
  pictures.dispose();
});

test("a picture of the old map that is already on its way does not arrive", () => {
  const worker = FakeWorker.current, { onmessage } = worker, onTheWay: { data: GroundDelivery }[] = [], pictures = new GroundPictures("above"), arrived: string[] = [];
  worker.onmessage = (event) => onTheWay.push(event);
  pictures.show(map(40));
  pictures.order(tile(0), () => arrived.push("old"));
  worker.paintAll();
  worker.onmessage = onmessage;
  pictures.show(map(40));
  pictures.order(tile(0), () => arrived.push("new"));
  assert.equal(onTheWay.length, 1);
  onTheWay.forEach(onmessage);
  assert.deepEqual(arrived, []);
  worker.paintAll();
  assert.deepEqual(arrived, ["new"]);
  pictures.dispose();
});

test("in 3D the ground at one's feet comes first, then the whole map in strips, and nothing before a frame is drawn", () => {
  const worker = FakeWorker.current, layout = map(80), viewer = { x: 60, z: 20 };
  worker.orders = [];
  const ground = new MapGround3d(layout), overview = (ground as unknown as { overview: THREE.DataTexture }).overview.image as { data: Uint8Array; width: number; height: number };
  assert.equal(worker.orders.length, 0);
  let frames = 0;
  while (ground.update(viewer.x, viewer.z)) { worker.paintAll(); assert.ok((frames += 1) < 500); }
  const first = worker.orders.slice(0, 4), strips = worker.orders.flatMap((job) => (job.kind === "overview" ? [job.rows!] : []));
  for (const job of first) assert.ok(job.kind === "tile" && Math.hypot((job.column + 0.5) * GROUND_TILE_M - viewer.x, (job.row + 0.5) * GROUND_TILE_M - viewer.z) < GROUND_TILE_M * 1.5, JSON.stringify(job));
  assert.deepEqual(worker.orders.slice(4, 4 + strips.length).map(({ kind }) => kind), strips.map(() => "overview"));
  assert.ok(strips.length > 10 && strips.every(({ from, to }) => to - from <= 16));
  const { pixels } = paintGroundOverview(planGround(layout), overview.width / 80), at = (overview.height >> 1) * overview.width + (overview.width >> 1);
  for (const i of [0, at, pixels.length - 1]) assert.deepEqual([...overview.data.subarray(i * 4, i * 4 + 3)], [pixels[i]! >> 16, (pixels[i]! >> 8) & 255, pixels[i]! & 255]);
  ground.dispose();
});
