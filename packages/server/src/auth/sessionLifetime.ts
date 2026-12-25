const DAY_MS = 24 * 60 * 60 * 1000;
/** A session that nobody uses ends after this time. */
export const SESSION_IDLE_MS = 7 * DAY_MS;
/** Every session ends after this time, also one that is used daily. The browser cookie lives as long; the database row decides. */
export const SESSION_MAX_MS = 90 * DAY_MS;
/** An extension is written only when it adds at least this much, so a busy person costs one write a day. */
const SESSION_EXTEND_STEP_MS = DAY_MS;

/** The new end of a session that is being used now, or null when the stored one is still good. */
export function extendedSessionEnd(createdAtMs: number, expiresAtMs: number, nowMs: number): Date | null {
  const end = Math.min(nowMs + SESSION_IDLE_MS, createdAtMs + SESSION_MAX_MS);
  return end - expiresAtMs >= SESSION_EXTEND_STEP_MS ? new Date(end) : null;
}
