import { planGround, type GroundPlan, type GroundView } from "@gammyverse/shared/surfaces";
import { sideThread } from "../../sideThread";
import { paintGroundJob, type GroundDelivery, type GroundJob, type GroundOrder, type GroundPicture, type GroundSource } from "./groundJobs";

/** Few pictures wait at a time, so that those asked for last, near the viewer, do not queue behind old wishes. */
const MAX_WAITING = 4;
/** Painting time per frame where there is no second thread. */
const FRAME_BUDGET_MS = 5;

type Waiting = { painter: GroundPictures; job: GroundJob; deliver: (picture: GroundPicture) => void };
const waiting = new Map<number, Waiting>();
let nextId = 1, nextUser = 1;

function deliver(id: number, picture: GroundPicture): void {
  const order = waiting.get(id);
  waiting.delete(id);
  order?.painter.receive(order, picture);
}
/** The one painting thread of the page. Without it pictures are painted right here. */
const paintingThread = sideThread<GroundDelivery>(() => new Worker(new URL("./groundPainter.worker.ts", import.meta.url), { type: "module" }), ({ id, picture }) => deliver(id, picture), () => {
  for (const [id, { painter, job }] of [...waiting]) deliver(id, painter.paintHere(job));
});

/** Orders pictures of one map's ground and hands them out when they are painted. */
export class GroundPictures {
  private readonly user = nextUser++;
  private source: GroundSource | null = null;
  private plan: GroundPlan | null = null;
  private version = 0;
  private known = 0;
  private orders = 0;
  private frameStartedAt = 0;

  constructor(private readonly view: GroundView) {}

  /** Another map, or the same after an edit. Pictures ordered for the old one never arrive. */
  show(source: GroundSource): GroundPlan {
    this.source = { dimensions: source.dimensions, ground: source.ground, floors: source.floors, walls: source.walls, doors: source.doors };
    this.version += 1;
    this.forget();
    return (this.plan = planGround(this.source));
  }
  startFrame(): void { this.frameStartedAt = performance.now(); }
  get mayOrder(): boolean { return paintingThread() ? this.orders < MAX_WAITING : performance.now() - this.frameStartedAt < FRAME_BUDGET_MS; }

  order(job: GroundJob, delivered: (picture: GroundPicture) => void): void {
    const worker = paintingThread();
    if (!worker) { delivered(this.paintHere(job)); return; }
    if (this.known !== this.version) { this.known = this.version; this.send(worker, { user: this.user, source: this.source!, view: this.view }); }
    const id = nextId++;
    this.orders += 1;
    waiting.set(id, { painter: this, job, deliver: delivered });
    this.send(worker, { user: this.user, id, job });
  }
  receive(order: Waiting, picture: GroundPicture): void {
    this.orders -= 1;
    order.deliver(picture);
  }
  paintHere(job: GroundJob): GroundPicture { return paintGroundJob(this.plan!, this.view, job); }
  private send(worker: Worker | null, message: GroundOrder): void { worker?.postMessage(message); }
  private forget(): void {
    for (const [id, { painter }] of waiting) if (painter === this) waiting.delete(id);
    this.orders = 0;
  }

  dispose(): void {
    this.forget();
    if (this.known) this.send(paintingThread(), { user: this.user, leave: true });
  }
}
