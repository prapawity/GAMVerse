import { inOneGo } from "@gammyverse/shared";
import { paintSprite, spriteKey, type SpriteOrder } from "./spritePixels";
import type { SpriteDelivery } from "./spriteThreads";

/** Paints the things of the 2D map beside the game. */
const thread = self as unknown as { onmessage: (event: MessageEvent<SpriteOrder>) => void; postMessage(delivery: SpriteDelivery, handOver?: Transferable[]): void };

thread.onmessage = ({ data: order }) => {
  const key = spriteKey(order);
  try {
    const pixels = inOneGo(paintSprite(order));
    thread.postMessage({ key, pixels }, Object.values(pixels).flatMap((picture) => (picture ? [picture.bytes.buffer] : [])));
  } catch (error) { thread.postMessage({ key, error: String(error) }); }
};
