import { spriteKey, type SpriteOrder } from "./spritePixels";

type Wish = { order: SpriteOrder; away: number };

/**
 * Decides which picture is painted next: first what the last drawn frame missed, nearest to the middle of the screen
 * first, then the rest of the map, so that it is ready before somebody walks or zooms there.
 */
export class SpriteOrders {
  private missed = new Map<string, Wish>();
  private queue: Wish[] = [];
  private rest: SpriteOrder[] = [];
  private readonly inWork = new Map<string, SpriteOrder>();
  private arrived = false;
  private shownAtMs = Number.NEGATIVE_INFINITY;

  /** @param isDone whether a picture is there already @param redrawEveryMs so often the map is drawn again while pictures arrive */
  constructor(private readonly isDone: (key: string) => boolean, private readonly redrawEveryMs: number) {}

  /** The frame that is drawn right now has no picture for this thing, `away` pixels from the middle of the screen. */
  miss(order: SpriteOrder, away: number): void {
    const key = spriteKey(order), known = this.missed.get(key);
    if (!known) this.missed.set(key, { order, away }); else known.away = Math.min(known.away, away);
  }
  /** The frame is complete. What left the screen loses its turn. */
  endFrame(): void {
    this.queue = [...this.missed].filter(([key]) => !this.inWork.has(key)).map(([, wish]) => wish).sort((a, b) => a.away - b.away);
  }
  startFrame(): void { this.missed = new Map(); }

  /** Everything else on the map, in the order in which it may be needed. */
  prepare(orders: readonly SpriteOrder[]): void { this.rest = [...orders].reverse(); }

  /** Takes the next order. `onlyMissed`: a second order for a busy thread is worth it only for what somebody waits for. */
  next(onlyMissed = false): SpriteOrder | undefined {
    for (let wish = this.queue.shift(); wish; wish = this.queue.shift()) if (this.take(wish.order)) return wish.order;
    if (onlyMissed) return undefined;
    for (let order = this.rest.pop(); order; order = this.rest.pop()) if (this.take(order)) return order;
    return undefined;
  }
  private take(order: SpriteOrder): boolean {
    const key = spriteKey(order);
    if (this.isDone(key) || this.inWork.has(key)) return false;
    this.inWork.set(key, order);
    return true;
  }

  delivered(key: string): void {
    this.inWork.delete(key);
    if (this.missed.has(key)) this.arrived = true;
  }
  /** A thread has stopped: what it had not delivered is ordered again. */
  lost(orders: readonly SpriteOrder[]): void {
    for (const order of orders) if (this.inWork.delete(spriteKey(order))) this.queue.unshift({ order, away: 0 });
    this.arrived = true;
  }
  /** True when the map has to be drawn again to show pictures that it missed. */
  redrawDue(nowMs: number): boolean {
    if (!this.arrived || nowMs - this.shownAtMs < this.redrawEveryMs) return false;
    this.arrived = false;
    this.shownAtMs = nowMs;
    return true;
  }
}
