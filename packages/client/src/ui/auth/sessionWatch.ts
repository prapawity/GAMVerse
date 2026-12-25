import { ENTRY_REFUSAL } from "@gammyverse/shared";

/** Requests below these paths carry the session; everything else (files, voice server) says nothing about it. */
const SESSION_PATHS = ["/auth/", "/offices", "/office-invites", "/media/", "/maintainer/", "/api/maintainer/"];
const HTTP_UNAUTHORIZED = 401;

type Options = { endpoint: string; username: string; fetcher: typeof fetch; onChange(ended: boolean, paused: boolean): void };

/**
 * Finds out that the sign-in ended while the page stays open. A 401 alone is not proof, because a wrong password gives
 * the same answer, so /auth/me decides. It also counts as ended when somebody else signed in within this browser.
 */
export function createSessionWatch({ endpoint, username, fetcher, onChange }: Options) {
  let ended = false, checking: Promise<void> | null = null, stopped = false;
  const base = endpoint.replace(/\/+$/, "");
  const check = () => checking ??= (async () => {
    try {
      const response = await fetcher(`${base}/auth/me`, { credentials: "include", cache: "no-store" });
      if (!response.ok && response.status !== HTTP_UNAUTHORIZED) return;
      // An unreadable "yes" throws and says nothing; an unreadable "no" is still a no.
      const answer = await (response.ok ? response.json() : response.json().catch(() => ({}))) as { user?: { username?: string }; reason?: unknown };
      const person = response.ok ? answer.user?.username : undefined;
      if (stopped || (person !== username) === ended) return;
      ended = !ended;
      onChange(ended, !response.ok && answer.reason === ENTRY_REFUSAL.paused);
    } catch { /* No connection says nothing about the session; the next request asks again. */ }
    finally { checking = null; }
  })();
  const isApi = (url: string) => { const path = url.startsWith(base) ? url.slice(base.length) : url; return SESSION_PATHS.some((prefix) => path.startsWith(prefix)); };
  return {
    check,
    /** Same answers as `fetcher`; only looks at the status. */
    fetch: (async (input, init) => {
      const response = await fetcher(input, init);
      if (response.status === HTTP_UNAUTHORIZED && !ended && !stopped && isApi(typeof input === "string" ? input : input instanceof URL ? input.href : input.url)) void check();
      return response;
    }) as typeof fetch,
    stop() { stopped = true; },
  };
}
