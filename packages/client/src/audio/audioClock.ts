/** A context whose clock runs below this share of real time drops the rest of the sound. After a freeze Chrome runs the filter at about 0.5. */
export const SLOW_CLOCK_RATIO = 0.9;
/** How long one comparison with real time takes at least. */
export const CLOCK_WINDOW_MS = 1_000;
/** One slow window can be a short hiccup of the computer; this many in a row are not. */
export const SLOW_WINDOWS = 2;

/** Compares the clock of an audio context with real time. */
export class AudioClock {
  private since: { audioMs: number; realMs: number } | null = null;
  private slowWindows = 0;

  /** The clock has run too slowly for several windows in a row. */
  get slow(): boolean { return this.slowWindows >= SLOW_WINDOWS; }

  read(audioSeconds: number, realMs: number): void {
    const audioMs = audioSeconds * 1_000;
    if (this.since && realMs - this.since.realMs < CLOCK_WINDOW_MS) return;
    if (this.since) this.slowWindows = audioMs - this.since.audioMs < (realMs - this.since.realMs) * SLOW_CLOCK_RATIO ? this.slowWindows + 1 : 0;
    this.since = { audioMs, realMs };
  }

  /** A context that stands still on purpose says nothing about its speed. */
  forget(): void { this.since = null; this.slowWindows = 0; }
}
