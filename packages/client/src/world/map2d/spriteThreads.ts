import type { SpriteOrders } from "./spriteOrders";
import { spriteKey, type SpriteOrder, type SpritePixels } from "./spritePixels";

export type SpriteDelivery = { key: string; pixels: SpritePixels } | { key: string; error: string };
type Thread = { worker: Worker; orders: SpriteOrder[] };

/** The page and the ground painter keep a processor core each. */
const CORES_FOR_OTHERS = 2, MOST_THREADS = 3;
/** One picture is painted and one waits, so that a thread never stands still between two frames. */
const ORDERS_PER_THREAD = 2;
/** After this time without work the threads end and give their memory back. */
const REST_MS = 20_000;

/** Paints pictures on a few threads of their own. */
export class SpriteThreads {
  private threads: Thread[] = [];
  private broken = typeof Worker === "undefined";
  private rest: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly orders: SpriteOrders, private readonly deliver: (key: string, pixels: SpritePixels | null) => void) {}

  /** False where the page has to paint everything itself, for example when an update has removed the file of the thread. */
  get usable(): boolean { return !this.broken; }

  /** Hands out orders to all threads that have time. */
  work(): void {
    if (this.broken) return;
    if (!this.threads.length) {
      const first = this.orders.next();
      if (!first) return;
      const count = Math.max(1, Math.min(MOST_THREADS, (navigator.hardwareConcurrency || 2) - CORES_FOR_OTHERS));
      this.threads = Array.from({ length: count }, () => this.start());
      this.send(this.threads[0]!, first);
    }
    for (let turn = 0; turn < ORDERS_PER_THREAD; turn += 1) for (const thread of this.threads) {
      if (thread.orders.length > turn) continue;
      const order = this.orders.next(turn > 0);
      if (order) this.send(thread, order);
    }
    // The map asks for work after every frame, also when there is none: that does not start the rest anew.
    if (this.threads.some(({ orders }) => orders.length)) { clearTimeout(this.rest); this.rest = undefined; }
    else this.rest ??= setTimeout(() => this.stop(), REST_MS);
  }

  private send(thread: Thread, order: SpriteOrder): void { thread.orders.push(order); thread.worker.postMessage(order); }

  private start(): Thread {
    const thread: Thread = { worker: new Worker(new URL("./spriteBaker.worker.ts", import.meta.url), { type: "module" }), orders: [] };
    thread.worker.onmessage = ({ data }: MessageEvent<SpriteDelivery>) => {
      thread.orders = thread.orders.filter((order) => spriteKey(order) !== data.key);
      this.deliver(data.key, "pixels" in data ? data.pixels : null);
      this.orders.delivered(data.key);
      this.work();
    };
    thread.worker.onerror = () => {
      const lost = this.threads.flatMap(({ orders }) => orders);
      this.broken = true;
      this.stop();
      this.orders.lost(lost);
    };
    return thread;
  }

  private stop(): void {
    clearTimeout(this.rest);
    this.rest = undefined;
    for (const { worker } of this.threads) worker.terminate();
    this.threads = [];
  }
}
