/** Whoever only looks into the flat map for a moment finds the 3D picture as it was. */
export const BUFFER_KEPT_MS = 10_000;
export const WARM_BUFFER_KEPT_MS = 30_000;
const WARM_BUFFER_LIMIT_BYTES = 64 * 1024 * 1024;
const BUFFER_ESTIMATED_BYTES_PER_PIXEL = 16;

/** Colour, depth and compositor copies grow with physical pixels. Large buffers release sooner. */
export function drawingBufferRetentionMs(widthPx: number, heightPx: number): number {
  return widthPx * heightPx * BUFFER_ESTIMATED_BYTES_PER_PIXEL <= WARM_BUFFER_LIMIT_BYTES ? WARM_BUFFER_KEPT_MS : BUFFER_KEPT_MS;
}

/**
 * Gives the full-size picture of the 3D scene back while the flat map is shown. It takes over a hundred megabytes on a
 * sharp screen. The scene itself stays: building it again would cost more memory and time than it saves.
 */
export class IdleDrawingBuffer {
  private timer: ReturnType<typeof setTimeout> | undefined;
  private small = false;

  constructor(private readonly shrink: () => void, private readonly restore: () => void, private readonly retentionMs: () => number = () => BUFFER_KEPT_MS) {}

  seen(shown: boolean): void {
    if (!shown) {
      if (!this.small) this.timer ??= setTimeout(() => { this.timer = undefined; this.small = true; this.shrink(); }, this.retentionMs());
      return;
    }
    this.dispose();
    if (this.small) { this.small = false; this.restore(); }
  }
  dispose(): void { clearTimeout(this.timer); this.timer = undefined; }
}
