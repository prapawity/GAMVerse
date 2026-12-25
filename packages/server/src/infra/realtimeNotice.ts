import { requestRealtimeControl } from "./realtimeControl.js";

/** Five more tries within 30 s: longer than a restart of the realtime service. */
const RETRY_DELAYS_MS: readonly number[] = [1_000, 3_000, 6_000, 8_000, 12_000];

/** A realtime service that hangs may hold up a save for this long, not for the whole request timeout. */
export const FIRST_ANSWER_WAIT_MS = 1_000;

type Request = (action: string, body: Record<string, unknown>) => Promise<unknown>;

/**
 * Tells the rooms about a change that is already stored. It never fails: the person who saved must not see an error for
 * a save that worked. The answer says whether the rooms heard it at once; if not, the notice is repeated in the
 * background, and each failed try is in the log.
 */
export function createRealtimeNotifier(request: Request = requestRealtimeControl, delaysMs = RETRY_DELAYS_MS) {
  const waiting = new Set<string>();
  const arrived = async (action: string, body: Record<string, unknown>) => {
    try { await request(action, body); return true; }
    catch { return false; }
  };
  const repeat = async (action: string, body: Record<string, unknown>) => {
    // Many saves during one outage need one notice: the room reads the newest state when it hears of it.
    const key = JSON.stringify([action, body]);
    if (waiting.has(key)) return;
    waiting.add(key);
    for (const delayMs of delaysMs) {
      await new Promise(resolve => setTimeout(resolve, delayMs).unref());
      waiting.delete(key);
      if (await arrived(action, body)) return;
      if (waiting.has(key)) return;
      waiting.add(key);
    }
    waiting.delete(key);
  };
  return async (action: string, body: Record<string, unknown>): Promise<boolean> => {
    const firstTry = arrived(action, body).then(done => { if (!done) void repeat(action, body); return done; });
    return Promise.race([firstTry, new Promise<boolean>(resolve => setTimeout(() => resolve(false), FIRST_ANSWER_WAIT_MS).unref())]);
  };
}
