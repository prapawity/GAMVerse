import { browserTimer, type Schedule } from "./voiceRetry";

/** How often it is checked whether anything has arrived from the voice server. */
export const PATH_CHECK_INTERVAL_MS = 500;
/** The same while something is missing. */
export const PATH_DOUBT_CHECK_INTERVAL_MS = 100;
/** From this gap between two checks on the page itself was held up, and the silence proves nothing. */
export const PATH_CHECK_HELD_UP_MS = 2_000;

/** The way of the sound between this browser and the voice server. */
export interface VoicePath {
  /** A number that grows with everything that arrives. Null while nothing can be read. */
  received(): Promise<number | null>;
  /** Asks the voice server for a sign of life over the same way. */
  ask(): void;
}

/** For how long nothing has arrived. Pure: the caller brings the numbers and the clock. */
export class VoicePathSilence {
  private received: number | null = null;
  private arrivedAtMs = 0;
  private checkedAtMs: number | null = null;

  note(received: number | null, nowMs: number): number {
    const heldUp = this.checkedAtMs === null || nowMs - this.checkedAtMs >= PATH_CHECK_HELD_UP_MS;
    this.checkedAtMs = nowMs;
    if (heldUp || (received !== null && received !== this.received)) this.arrivedAtMs = nowMs;
    if (received !== null) this.received = received;
    return nowMs - this.arrivedAtMs;
  }
}

/**
 * Tells again and again for how long nothing has arrived from the voice server. The library notices a dead path only
 * after about 15 seconds. When nobody talks almost nothing arrives either, so the watch asks before it doubts.
 */
export class VoicePathWatch {
  private silence = new VoicePathSilence();
  private cancel: (() => void) | null = null;
  private round = 0;
  private before: number | null = null;
  private proven = false;
  constructor(private readonly path: VoicePath, /** `proven`: something has arrived since the start. */ private readonly silentFor: (silentMs: number, proven: boolean) => void,
    private readonly schedule: Schedule = browserTimer, private readonly nowMs: () => number = () => performance.now()) {}

  start(): void {
    this.stop();
    this.silence = new VoicePathSilence();
    this.before = null;
    this.proven = false;
    void this.check(this.round);
  }
  /** Something is wrong with the line: look now. */
  hurry(): void {
    if (!this.cancel) return;
    this.cancel();
    this.cancel = null;
    void this.check(++this.round);
  }
  stop(): void {
    this.round++;
    this.cancel?.();
    this.cancel = null;
  }
  private async check(round: number): Promise<void> {
    const received = await this.path.received().catch(() => null);
    if (round !== this.round) return;
    const silentMs = this.silence.note(received, this.nowMs());
    this.proven ||= received !== null && this.before !== null && received !== this.before;
    this.before = received ?? this.before;
    const doubt = silentMs > 0 || !this.proven;
    if (doubt) this.path.ask();
    this.cancel = this.schedule(() => { this.cancel = null; void this.check(round); }, doubt ? PATH_DOUBT_CHECK_INTERVAL_MS : PATH_CHECK_INTERVAL_MS);
    this.silentFor(silentMs, this.proven);
  }
}
