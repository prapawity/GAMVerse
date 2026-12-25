import { planGround, type GroundPlan, type GroundView } from "@gammyverse/shared/surfaces";
import { paintGroundJob, type GroundDelivery, type GroundOrder } from "./groundJobs";

/**
 * The orders of all maps on the page, painted one per turn. The painting thread reads its messages between two turns,
 * so after a change it does not paint pictures of the old map first.
 */
export class PaintingQueue {
  private readonly maps = new Map<number, { plan: GroundPlan; view: GroundView }>();
  private orders: Extract<GroundOrder, { id: number }>[] = [];
  private turnAsked = false;

  constructor(private readonly deliver: (delivery: GroundDelivery) => void, private readonly askForTurn: () => void) {}

  take(message: GroundOrder): void {
    if ("job" in message) { this.orders.push(message); this.nextTurn(); return; }
    // Another map, or none: what was ordered for the old one is out of date.
    this.orders = this.orders.filter(({ user }) => user !== message.user);
    if ("source" in message) this.maps.set(message.user, { plan: planGround(message.source), view: message.view }); else this.maps.delete(message.user);
  }

  /** Paints the oldest order. */
  turn(): void {
    this.turnAsked = false;
    const order = this.orders.shift(), map = order && this.maps.get(order.user);
    if (map) this.deliver({ id: order.id, picture: paintGroundJob(map.plan, map.view, order.job) });
    if (this.orders.length) this.nextTurn();
  }

  private nextTurn(): void {
    if (this.turnAsked) return;
    this.turnAsked = true;
    this.askForTurn();
  }
}
