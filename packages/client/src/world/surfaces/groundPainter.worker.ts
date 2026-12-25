import { planGround, type GroundPlan, type GroundView } from "@gammyverse/shared/surfaces";
import { paintGroundJob, type GroundDelivery, type GroundOrder } from "./groundJobs";

/** Paints the ground beside the game, so that a new piece of map never holds up a frame. */
const maps = new Map<number, { plan: GroundPlan; view: GroundView }>();
const thread = self as unknown as { onmessage: (event: MessageEvent<GroundOrder>) => void; postMessage(delivery: GroundDelivery, handOver: Transferable[]): void };

thread.onmessage = ({ data: order }) => {
  if ("source" in order) { maps.set(order.user, { plan: planGround(order.source), view: order.view }); return; }
  if ("leave" in order) { maps.delete(order.user); return; }
  const map = maps.get(order.user);
  if (!map) return;
  const picture = paintGroundJob(map.plan, map.view, order.job);
  thread.postMessage({ id: order.id, picture }, [picture.buffer]);
};
