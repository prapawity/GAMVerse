import { OFFICE_PREFERENCE_PATH, OFFICE_PROTOCOL_VERSION, OFFICE_JOIN_REFUSAL } from "@gammyverse/shared/officeProtocol";
import type { OfficeJoinOptions } from "@gammyverse/shared";
import { HTTP_ANSWER_LIMIT_MS } from "./freshHttpLines";

type PreferenceRequest = (url: string, init: RequestInit) => Promise<{ ok: boolean; json(): Promise<unknown> }>;

/** A missing preference or an unavailable new line keeps the established way into the office. */
export async function chooseOfficeConnection<T>(
  endpoint: string,
  options: OfficeJoinOptions,
  legacy: () => Promise<T>,
  next: () => Promise<T>,
  request: PreferenceRequest = fetch,
): Promise<T> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), HTTP_ANSWER_LIMIT_MS);
  let preferred = false;
  try {
    const url = new URL(`${OFFICE_PREFERENCE_PATH}/${options.officeId}`, endpoint.replace(/^ws/, "http"));
    const response = await request(url.toString(), { credentials: "include", cache: "no-store", signal: abort.signal });
    const value: unknown = response.ok ? await response.json() : null;
    preferred = typeof value === "object" && value !== null && "version" in value && value.version === OFFICE_PROTOCOL_VERSION;
  } catch { /* A server from before this protocol has no preference endpoint. */ }
  finally { clearTimeout(timer); }
  if (preferred) {
    try { return await next(); }
    catch (error) {
      // The shared room already made its admission decision. Preserve its rate limit and refusal.
      if (typeof error === "object" && error !== null && "code" in error
          && Object.values(OFFICE_JOIN_REFUSAL).some(code => code === error.code)) throw error;
      // A proxy or an older realtime process may not accept the new WebSocket path yet.
    }
  }
  return legacy();
}
