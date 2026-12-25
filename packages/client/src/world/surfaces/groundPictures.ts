import { planGround, type GroundPlan, type GroundView } from "@gammyverse/shared/surfaces";
import { paintGroundJob, type GroundDelivery, type GroundJob, type GroundOrder, type GroundPicture, type GroundSource } from "./groundJobs";

/** Few pictures wait at a time, so that those asked for last, near the viewer, do not queue behind old wishes. */
const MAX_WAITING = 4;
/** Painting time per frame where there is no second thread. */
const FRAME_BUDGET_MS = 5;

type Waiting = { painter: GroundPictures; version: number; job: GroundJob; deliver: (picture: GroundPicture) => void };
const waiting = new Map<number, Waiting>();
let nextId = 1, nextUser = 1;
let thread: Worker | null | undefined;

function deliver(id: number, picture: GroundPicture): void {
  const order = waiting.get(id);
  waiting.delete(id);
  order?.painter.receive(order, picture);
}
/** The one painting thread of the page, or null where it cannot run: then pictures are painted right here. */
function paintingThread(): Worker | null {
  if (thread !== undefined) return thread;
  if (typeof Worker === "undefined") return (thread = null);
  const worker = new Worker(new URL("./groundPainter.worker.ts", import.meta.url), { type: "module" });
  worker.onmessage = ({ data }: MessageEvent<GroundDelivery>) => deliver(data.id, data.picture);
  worker.onerror = () => {
    thread = null;
    for (const [id, order] of [...waiting]) deliver(id, order.painter.paintHere(order.job));
  };
  return (thread = worker);
}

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

  /** Another map, or the same after an edit. Pictures of the old one that are still being painted are thrown away. */
  show(source: GroundSource): GroundPlan {
    this.source = { dimensions: source.dimensions, ground: source.ground, floors: source.floors, walls: source.walls, doors: source.doors };
    this.version += 1;
    this.orders = 0;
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
    waiting.set(id, { painter: this, version: this.version, job, deliver: delivered });
    this.send(worker, { user: this.user, id, job });
  }
  receive(order: Waiting, picture: GroundPicture): void {
    if (order.version !== this.version) return;
    this.orders -= 1;
    order.deliver(picture);
  }
  paintHere(job: GroundJob): GroundPicture { return paintGroundJob(this.plan!, this.view, job); }
  private send(worker: Worker, message: GroundOrder): void { worker.postMessage(message); }

  dispose(): void {
    this.version += 1;
    if (this.known) this.send(thread ?? { postMessage: () => undefined } as unknown as Worker, { user: this.user, leave: true });
  }
}
