import { readSessionAccount } from "./sessionValidation";

/** Requests below these paths carry the session; everything else says nothing about it. */
const SESSION_PATHS = ["/auth/", "/offices", "/office-invites", "/media/", "/maintainer/", "/api/maintainer/"];
const HTTP_UNAUTHORIZED = 401;
export const SESSION_CHECK_LIMIT_MS = 5_000;
export const SESSION_CHECK_RETRY_DELAYS_MS = [500, 1_500, 3_000] as const;
type Schedule = (run: () => void, delayMs: number) => () => void;
const scheduleLater: Schedule = (run, delayMs) => { const timer = setTimeout(run, delayMs); return () => clearTimeout(timer); };
type Options = { endpoint: string; username: string; fetcher: typeof fetch; initialEnded?: boolean; schedule?: Schedule; onChange(ended: boolean, paused: boolean): void };

/** Only /auth/me decides access. An inconclusive answer gets a bounded retry, never an idle poll. */
export function createSessionWatch({ endpoint, username, fetcher, onChange, initialEnded = false, schedule = scheduleLater }: Options) {
  let ended = initialEnded, checking: Promise<void> | null = null, stopped = false, retryIndex = 0;
  let controller: AbortController | null = null, cancelRetry: (() => void) | null = null;
  const base = endpoint.replace(/\/+$/, "");
  const checkOnce = (): Promise<void> => {
    if (stopped) return Promise.resolve();
    if (checking) return checking;
    const request = controller = new AbortController();
    const cancelLimit = schedule(() => request.abort(new DOMException("Session check timed out", "TimeoutError")), SESSION_CHECK_LIMIT_MS);
    checking = (async () => {
      let confirmed = false;
      try {
        const answer = await readSessionAccount(fetcher, `${base}/auth/me`, request.signal);
        if (stopped || !answer) return;
        confirmed = true;
        if ((answer.username !== username) === ended) return;
        ended = !ended;
        onChange(ended, answer.paused);
      } catch { /* A failed check never decides authentication. */ }
      finally {
        cancelLimit();
        if (controller === request) controller = null;
        checking = null;
        if (confirmed) retryIndex = 0;
        else if (!stopped && retryIndex < SESSION_CHECK_RETRY_DELAYS_MS.length) {
          const delayMs = SESSION_CHECK_RETRY_DELAYS_MS[retryIndex++]!;
          cancelRetry = schedule(() => { cancelRetry = null; void checkOnce(); }, delayMs);
        }
      }
    })();
    return checking;
  };
  const check = () => {
    if (!checking) { cancelRetry?.(); cancelRetry = null; retryIndex = 0; }
    return checkOnce();
  };
  const isApi = (url: string) => { const path = url.startsWith(base) ? url.slice(base.length) : url; return SESSION_PATHS.some(prefix => path.startsWith(prefix)); };
  return {
    check,
    /** A hint may follow an older account answer. Verify once after it settles. */
    changed: async () => { const pending = checking; if (pending) await pending; if (!stopped) await check(); },
    fetch: (async (input, init) => {
      const response = await fetcher(input, init);
      if (response.status === HTTP_UNAUTHORIZED && !ended && !stopped && isApi(typeof input === "string" ? input : input instanceof URL ? input.href : input.url)) void check();
      return response;
    }) as typeof fetch,
    stop() { stopped = true; cancelRetry?.(); cancelRetry = null; controller?.abort(); },
  };
}
