import type { PlainKey } from "../words/words";

export type AskedFor = "microphone" | "camera" | "screen";
export type Permission = "granted" | "denied" | "prompt" | "unknown";
/** What the question to the browser led to. `now` is set when the person or the browser said no. */
export interface PermissionAnswer { readonly say: PlainKey; readonly now?: Permission }

/** The names of the faults come from the browser (DOMException.name). */
const REFUSED: readonly string[] = ["NotAllowedError", "SecurityError"], CLOSED: readonly string[] = ["NotAllowedError", "AbortError"];
export function refusedAnswer(kind: AskedFor, faultName: string): PermissionAnswer {
  if (kind === "screen") return { say: CLOSED.includes(faultName) ? "set.shareStopped" : faultName === "NotSupportedError" ? "set.cannot" : "set.notChecked" };
  if (REFUSED.includes(faultName)) return { say: "set.blockedHelp", now: "denied" };
  return { say: faultName === "NotFoundError" ? "settings.noDevice" : faultName === "NotSupportedError" ? "set.cannot" : "set.notChecked" };
}
export const permissionWord = (permission: Permission): PlainKey => permission === "granted" ? "set.allowed" : permission === "denied" ? "set.blocked" : "set.notAsked";
