/** One frame owner for a retained scene. Only the active view schedules a frame. */
export class SceneFrameLoop {
  private frameId: number | null = null;
  private epoch = 0;
  private disposed = false;
  constructor(private readonly enabled: () => boolean, private readonly draw: (nowMs: number) => void, private readonly request: (frame: (nowMs: number) => void) => number = frame => requestAnimationFrame(frame), private readonly cancel: (id: number) => void = id => cancelAnimationFrame(id)) {}
  wake(): void {
    this.epoch += 1;
    if (this.frameId !== null) this.cancel(this.frameId);
    this.frameId = null;
    if (!this.disposed && this.enabled()) this.queue(this.epoch);
  }
  private queue(epoch: number): void {
    this.frameId = this.request(nowMs => {
      if (this.disposed || epoch !== this.epoch) return;
      this.frameId = null;
      if (!this.enabled()) return;
      this.draw(nowMs);
      if (!this.disposed && epoch === this.epoch && this.enabled()) this.queue(epoch);
    });
  }
  dispose(): void { this.disposed = true; this.wake(); }
}