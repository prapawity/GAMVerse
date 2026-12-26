/** Relate room timestamps to the monotonic browser clock for this connection. */
export class SignalClock {
  private offsetMs: number | undefined;

  constructor(private readonly localNowMs = () => performance.now()) {}

  receive(serverNowMs: number, localNowMs: number): void {
    // Transit and main-thread delays can only increase the observed offset.
    const observedMs = localNowMs - serverNowMs;
    this.offsetMs = this.offsetMs === undefined ? observedMs : Math.min(this.offsetMs, observedMs);
  }

  localStart(serverStartedAtMs: number): number | undefined {
    if (this.offsetMs === undefined || !Number.isFinite(serverStartedAtMs) || serverStartedAtMs <= 0) return undefined;
    // Once we see a gesture, it has already started. Refine an initially delayed sample.
    this.receive(serverStartedAtMs, this.localNowMs());
    return serverStartedAtMs + this.offsetMs;
  }
}
