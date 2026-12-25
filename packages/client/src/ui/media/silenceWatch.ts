/** Smaller than the smallest step of 16-bit sound: the microphone delivers zeros and nothing else. Even a very quiet room is louder. */
export const DIGITAL_SILENCE_PEAK = 1 / 32_768;
/** How long a microphone delivers only zeros before the person is told. */
export const SILENCE_WARNING_MS = 5_000;
/** Some microphones deliver zeros whenever nobody speaks. After every wrong alarm the watch waits twice as long, up to this. */
export const SILENCE_WARNING_MAX_MS = 60_000;

/** Decides from the loudest sample since the last look whether a switched-on microphone delivers anything at all. */
export class SilenceWatch {
  private sinceMs: number | null = null;
  private waitMs = SILENCE_WARNING_MS;
  private warned = false;

  feed(peak: number, nowMs: number): boolean {
    if (peak >= DIGITAL_SILENCE_PEAK) {
      if (this.warned) this.waitMs = Math.min(this.waitMs * 2, SILENCE_WARNING_MAX_MS);
      this.sinceMs = null;
      return this.warned = false;
    }
    this.sinceMs ??= nowMs;
    return this.warned = this.warned || nowMs - this.sinceMs >= this.waitMs;
  }
  /** Nothing can be said about the time before: the microphone was off, or taken away. */
  pause(): void { this.sinceMs = null; this.warned = false; }
}
