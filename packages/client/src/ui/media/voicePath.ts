import { browserTimer, type Schedule } from "./voiceRetry";

/** How often it is checked whether anything has arrived from the voice server. */
export const PATH_CHECK_INTERVAL_MS = 500;
/** The same while something is missing. */
export const PATH_DOUBT_CHECK_INTERVAL_MS = 100;
/** From this gap between two checks on the page itself was held up, and the silence proves nothing. */
export const PATH_CHECK_HELD_UP_MS = 2_000;
/** A joined room has opened its way for the sound. If so many in a row still count nothing, this browser counts wrongly. */
export const ROOMS_WITHOUT_PROOF_LIMIT = 2;

/** The way of the sound between this browser and the voice server. */
export interface VoicePath {
  /** A number that grows with everything that arrives. Null while nothing can be read, which says nothing about the line. */
  received(): Promise<number | null>;
  /** Asks the voice server for a sign of life over the same way. */
  ask(): void;
}

/** For how long nothing has arrived. Pure: the caller brings the numbers and the clock. */
export class VoicePathSilence {
  private received: number | null = null;
  private arrivedAtMs = 0;
  private checkedAtMs: number | null = null;

  note(received: number, nowMs: number): number {
    const heldUp = this.checkedAtMs === null || nowMs - this.checkedAtMs >= PATH_CHECK_HELD_UP_MS;
    this.checkedAtMs = nowMs;
    if (heldUp || received !== this.received) this.arrivedAtMs = nowMs;
    this.received = received;
    return nowMs - this.arrivedAtMs;
  }
}

/** Remembers over all rooms of one session whether the numbers of this browser are worth anything. */
export class VoicePathTrust {
  private proven = false;
  private roomsWithoutProof = 0;
  /** Silence may be acted on. Otherwise the library decides alone, as it did before there was a watch. */
  get counts(): boolean { return this.proven || this.roomsWithoutProof < ROOMS_WITHOUT_PROOF_LIMIT; }
  arrived(): void { this.proven = true; }
  silent(): void { if (!this.proven) this.roomsWithoutProof++; }
}

export interface VoicePathListener {
  /** `proven`: something has arrived since the start. */
  silentFor(silentMs: number, proven: boolean): void;
  /** Nothing could be read since the start, so nobody can say how the line is. */
  unreadable(): void;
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
  constructor(private readonly path: VoicePath, private readonly listener: VoicePathListener,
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
    if (received === null) {
      this.next(round, PATH_CHECK_INTERVAL_MS);
      if (this.before === null) this.listener.unreadable();
      return;
    }
    const silentMs = this.silence.note(received, this.nowMs());
    this.proven ||= this.before !== null && received !== this.before;
    this.before = received;
    const doubt = silentMs > 0 || !this.proven;
    if (doubt) this.path.ask();
    this.next(round, doubt ? PATH_DOUBT_CHECK_INTERVAL_MS : PATH_CHECK_INTERVAL_MS);
    this.listener.silentFor(silentMs, this.proven);
  }
  private next(round: number, delayMs: number): void { this.cancel = this.schedule(() => { this.cancel = null; void this.check(round); }, delayMs); }
}
