import type { GroundDelivery, GroundOrder } from "./groundJobs";
import { PaintingQueue } from "./paintingQueue";

/** Paints the ground beside the game, so that a new piece of map never holds up a frame. */
const thread = self as unknown as { onmessage: (event: MessageEvent<GroundOrder>) => void; postMessage(delivery: GroundDelivery, handOver: Transferable[]): void };
// A message to itself waits behind those that are already here, and unlike a timer it is not slowed down.
const { port1, port2 } = new MessageChannel();
const queue = new PaintingQueue((delivery) => thread.postMessage(delivery, [delivery.picture.buffer]), () => port2.postMessage(null));
port1.onmessage = () => queue.turn();
thread.onmessage = ({ data }) => queue.take(data);
