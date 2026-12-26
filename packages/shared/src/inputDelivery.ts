export const INPUT_MIN_INTERVAL_MS = 30;
export const INPUT_HEARTBEAT_INTERVAL_MS = 50;
export const RECONNECTION_SEAT_TIMEOUT_SECONDS = 20;
/** A dropped realtime connection may return within this time without the person leaving voice, on the server and in the browser. */
export const CONNECTION_GRACE_MS = 8_000;

export interface MovementInput {
  x: number;
  z: number;
  sprint?: boolean;
  facingYaw?: number;
  moveSeq?: number;
}

/** Keeps only the latest intent; callers retry it on the next heartbeat. */
export class InputSendGate {
  private lastSentInput: MovementInput | null = null;
  private lastSentAtMs = Number.NEGATIVE_INFINITY;

  take(input: MovementInput, nowMs: number): MovementInput | null {
    const elapsedMs = nowMs - this.lastSentAtMs;
    const stopping = this.lastSentInput !== null && (this.lastSentInput.x !== 0 || this.lastSentInput.z !== 0) && input.x === 0 && input.z === 0;
    if (!stopping && elapsedMs < INPUT_MIN_INTERVAL_MS) return null;
    const changed =
      !this.lastSentInput ||
      input.x !== this.lastSentInput.x ||
      input.z !== this.lastSentInput.z ||
      Boolean(input.sprint) !== Boolean(this.lastSentInput.sprint) ||
      input.facingYaw !== this.lastSentInput.facingYaw;
    if (!changed && elapsedMs < INPUT_HEARTBEAT_INTERVAL_MS) return null;
    this.lastSentInput = { ...input };
    this.lastSentAtMs = nowMs;
    return input;
  }
}

/** A zero acknowledgment means that no numbered movement has been received yet. */
export function isMovementSequence(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 0xffffffff;
}
