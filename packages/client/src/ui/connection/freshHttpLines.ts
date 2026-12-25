import { getRealtimeEndpoint } from "../../realtimeEndpoint";

/** A good line answers this small question far sooner; a line that needs longer is tried anyway afterwards. */
export const HTTP_ANSWER_LIMIT_MS = 1_500;
/** A browser keeps up to six open lines to one server. */
const LINES_TO_ONE_SERVER_COUNT = 6;

type Ask = (signal: AbortSignal) => Promise<unknown>;
const askServer: Ask = signal => fetch(`${getRealtimeEndpoint()}/health/live`, { cache: "no-store", signal });

/**
 * After sleep or a change of network the browser still holds HTTP lines that are dead, and would send the next request
 * down one of them, where it waits until its own limit. A small question that is given up makes the browser close such
 * a line. Ends as soon as anything answers, never fails, and takes at most twice the limit.
 */
export async function freshHttpLines(ask: Ask = askServer): Promise<void> {
  for (const count of [1, LINES_TO_ONE_SERVER_COUNT]) {
    const giveUp = new AbortController(), timer = setTimeout(() => giveUp.abort(), HTTP_ANSWER_LIMIT_MS);
    let refused = false;
    const answers = Array.from({ length: count }, async () => {
      try { await ask(giveUp.signal); return true; } catch { refused ||= !giveUp.signal.aborted; return false; }
    });
    // One answer is enough to go on; the other questions still end at the limit and free their lines.
    const answered = await new Promise<boolean>(resolve => {
      for (const answer of answers) void answer.then(good => { if (good) resolve(true); });
      void Promise.all(answers).then(() => { clearTimeout(timer); resolve(false); });
    });
    if (answered || refused) return;
  }
}
