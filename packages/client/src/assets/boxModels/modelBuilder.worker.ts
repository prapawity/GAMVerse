import { modelShapeOf } from "./modelGrids";
import type { ModelDelivery } from "./modelThread";

/** Builds models beside the game. */
const thread = self as unknown as { onmessage: (event: MessageEvent<string>) => void; postMessage(delivery: ModelDelivery, handOver?: Transferable[]): void };

thread.onmessage = ({ data: id }) => {
  try {
    const shape = modelShapeOf(id);
    thread.postMessage({ id, shape }, Object.values(shape).map(({ buffer }) => buffer));
  } catch (error) { thread.postMessage({ id, error: String(error) }); }
};
