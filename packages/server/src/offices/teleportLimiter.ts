/** Fast double-clicking stays below this; a script that sends one with every message does not. */
export const TELEPORTS_PER_SECOND = 4;
export const TELEPORT_BURST = 8;

/** Each teleport can regroup everybody nearby, so one person may cause only a few of them per second. */
export class TeleportLimiter {
  private readonly bySession = new Map<string, { left: number; atMs: number }>();

  admit(sessionId: string, nowMs = performance.now()) {
    const last = this.bySession.get(sessionId) ?? { left: TELEPORT_BURST, atMs: nowMs };
    const left = Math.min(TELEPORT_BURST, last.left + (nowMs - last.atMs) / 1_000 * TELEPORTS_PER_SECOND);
    this.bySession.set(sessionId, { left: left >= 1 ? left - 1 : left, atMs: nowMs });
    return left >= 1;
  }

  forget(sessionId: string) { this.bySession.delete(sessionId); }
}
