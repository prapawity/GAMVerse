import { sideThread } from "../../sideThread";
import { buildInTurn } from "../figures/buildInTurn";
import type { ModelShape } from "../voxelArt/modelShape";
import { modelShapeOf } from "./modelGrids";

export type ModelDelivery = { id: string; shape: ModelShape } | { id: string; error: string };
type Waiting = { resolve: (shape: ModelShape | Promise<ModelShape>) => void; reject: (error: Error) => void };

const waiting = new Map<string, Waiting>();
const buildHere = (id: string) => buildInTurn(() => modelShapeOf(id));

const modelThread = sideThread<ModelDelivery>(() => new Worker(new URL("./modelBuilder.worker.ts", import.meta.url), { type: "module" }), (delivery) => {
  const order = waiting.get(delivery.id);
  waiting.delete(delivery.id);
  if ("shape" in delivery) order?.resolve(delivery.shape); else order?.reject(new Error(delivery.error));
}, () => {
  for (const [id, { resolve }] of waiting) resolve(buildHere(id));
  waiting.clear();
});

/** Orders a model from the second thread; without one it is built here, one model per turn. Ask once per model. */
export function orderModelShape(id: string): Promise<ModelShape> {
  const thread = modelThread();
  if (!thread) return buildHere(id);
  return new Promise((resolve, reject) => { waiting.set(id, { resolve, reject }); thread.postMessage(id); });
}
