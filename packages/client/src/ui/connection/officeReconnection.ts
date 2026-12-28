// Colyseus 0.18 close codes; 4002 reserves a server seat but bypasses SDK retries.
export const WITH_ERROR_CLOSE_CODE = 4002;
export const ABNORMAL_CLOSE_CODE = 1006;
export const CONSENTED_CLOSE_CODE = 4000;
/** Closes the line in the page at once, without waiting for the other side. */
export const LINE_DEAD_CLOSE_CODE = 4010;
// SDK backoff: 0.5 + 1 + 2 + 6 * 3 = 21.5 s, covering the 20 s seat window.
export const RECONNECT_MAX_RETRIES_COUNT = 9;
export const RECONNECT_INITIAL_DELAY_MS = 250;
export const RECONNECT_MAX_DELAY_MS = 3_000;
export const RECONNECT_MIN_UPTIME_MS = 0;
export const DROP_EVENT_LABEL = "office.connection.dropped";
export const LEAVE_EVENT_LABEL = "office.connection.left";

export function reconnectCloseCode(code: number): number {
  return code === WITH_ERROR_CLOSE_CODE ? ABNORMAL_CLOSE_CODE : code;
}
