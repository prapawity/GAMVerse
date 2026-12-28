/** Whoever only looks into the flat map for a moment finds the 3D picture as it was. */
export const BUFFER_KEPT_MS = 10_000;

/**
 * Gives the full-size picture of the 3D scene back while the flat map is shown. It takes over a hundred megabytes on a
 * sharp screen. The scene itself stays: building it again would cost more memory and time than it saves.
 */
export class IdleDrawingBuffer {
  private timer: ReturnType<typeof setTimeout> | undefined;
  private small = false;

  constructor(private readonly shrink: () => void, private readonly restore: () => void) {}

  seen(shown: boolean): void {
    if (!shown) {
      if (!this.small) this.timer ??= setTimeout(() => { this.timer = undefined; this.small = true; this.shrink(); }, BUFFER_KEPT_MS);
      return;
    }
    this.dispose();
    if (this.small) { this.small = false; this.restore(); }
  }
  dispose(): void { clearTimeout(this.timer); this.timer = undefined; }
}
