const SCENE_JOB_BUDGET_MS = 3;
const SCENE_JOBS_PER_FRAME = 24;
const PRIORITY_CELL_M = 16;
type Position = { x: number; z: number };
type Job = { key: string; position: Position; requiredInEditor: boolean; run(): void };

/** Initial scene work advances only when its owner draws an active 3D frame. */
export class ProgressiveSceneJobs {
  private readonly jobs = new Map<string, Job>();
  private ordered: Job[] = [];
  private observerCell = "";
  private dirty = false;
  constructor(private readonly nowMs: () => number = () => performance.now()) {}

  enqueue(key: string, position: Position, run: () => void, requiredInEditor = false): void {
    this.jobs.set(key, { key, position, requiredInEditor, run });
    this.dirty = true;
  }
  cancel(key: string): void { this.jobs.delete(key); }
  get pendingCount(): number { return this.jobs.size; }

  drain(observer: Position, editing = false): void {
    if (!this.jobs.size) return;
    const startedAtMs = this.nowMs();
    // Editors need every selection/support/collision target on their first frame.
    // Models and scenery can continue filling through the regular budget.
    if (editing) for (const job of this.jobs.values()) {
      if (!job.requiredInEditor) continue;
      this.jobs.delete(job.key);
      job.run();
    }
    const cell = `${Math.floor(observer.x / PRIORITY_CELL_M)},${Math.floor(observer.z / PRIORITY_CELL_M)}`;
    if (this.dirty || cell !== this.observerCell) {
      const distance = (job: Job) => (job.position.x - observer.x) ** 2 + (job.position.z - observer.z) ** 2;
      // Reverse order lets the nearest job be removed without shifting the entire queue.
      this.ordered = [...this.jobs.values()].sort((a, b) => distance(b) - distance(a));
      this.observerCell = cell;
      this.dirty = false;
    }
    let count = 0;
    while (this.ordered.length && count < SCENE_JOBS_PER_FRAME) {
      const job = this.ordered.pop()!;
      if (this.jobs.get(job.key) !== job) continue;
      this.jobs.delete(job.key);
      job.run();
      count += 1;
      if (this.nowMs() - startedAtMs >= SCENE_JOB_BUDGET_MS) break;
    }
  }
}
