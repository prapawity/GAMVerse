import { ENTRY_REFUSAL } from "@gammyverse/shared";

/** Includes reading JSON. Abort wins even when a transport or body reader ignores its signal. */
export function readSessionAccount(fetcher: typeof fetch, url: string, signal: AbortSignal): Promise<{ username?: string; paused: boolean } | null> {
  return new Promise((resolve, reject) => {
    const aborted = () => { signal.removeEventListener("abort", aborted); reject(signal.reason); };
    if (signal.aborted) { aborted(); return; }
    signal.addEventListener("abort", aborted, { once: true });
    const read = async () => {
      const response = await fetcher(url, { credentials: "include", cache: "no-store", signal });
      if (!response.ok && response.status !== 401) return null;
      const answer = await (response.ok ? response.json() : response.json().catch(() => ({}))) as { user?: { username?: string }; reason?: unknown };
      if (!response.ok) return { paused: answer?.reason === ENTRY_REFUSAL.paused };
      const username = answer?.user?.username;
      return typeof username === "string" && username ? { username, paused: false } : null;
    };
    void read().then(resolve, reject).finally(() => signal.removeEventListener("abort", aborted));
  });
}
