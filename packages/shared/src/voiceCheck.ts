import { conversationRecord as record } from "./conversationValidation.js";
import { isOfficeId } from "./officeConnection.js";

/** blocked: the voice server answers, but no way for sound opens. no-answer: it does not answer. no-sound: connected, and nothing comes through. */
export const VOICE_PROBLEM_REASONS = ["blocked", "no-answer", "no-sound"] as const;
/** How sound travels: straight (udp, tcp), or by way of the relay. "443" is the relay that looks like a website. */
export const VOICE_WAYS = ["udp", "tcp", "turn-udp", "turn-tcp", "443"] as const;
export const BROWSER_FAMILIES = ["chrome", "edge", "firefox", "safari", "other"] as const;
export type VoiceProblemReason = typeof VOICE_PROBLEM_REASONS[number];
export type VoiceWay = typeof VOICE_WAYS[number];
export type BrowserFamily = typeof BROWSER_FAMILIES[number];

/** Says only that voice failed and how. No address, no name of a person or device, and no content. */
export type VoiceProblemReport = { reason: VoiceProblemReason; way: VoiceWay | null; browser: BrowserFamily };
export type ConnectionCheckRequest = { officeId: string };
/** Two tickets for a room made for one check: `speak` may only send a microphone, `listen` may only hear. */
export type ConnectionCheckTickets = { url: string; speak: string; listen: string };
/** `voiceAnswers`: whether the office itself reaches the voice server. Then a browser without an answer is held back by its own network. */
export type ConnectionCheckGrant = ConnectionCheckTickets & { voiceAnswers: boolean | null };
/** Whether the voice server answers, and since when it does not (ms since 1970). */
export type VoiceServerState = { answers: boolean | null; silentSinceMs: number | null };
/** People for whom voice failed in the last 24 hours. */
export type VoiceProblemCounts = { people: number; blocked: number };

const only = (value: Record<string, unknown>, keys: readonly string[]): boolean => Object.keys(value).every(key => keys.includes(key));
const oneOf = (values: readonly string[], value: unknown): boolean => typeof value === "string" && values.includes(value);

export function isVoiceProblemReport(value: unknown): value is VoiceProblemReport {
  return record(value) && only(value, ["reason", "way", "browser"]) && oneOf(VOICE_PROBLEM_REASONS, value.reason)
    && (value.way === null || oneOf(VOICE_WAYS, value.way)) && oneOf(BROWSER_FAMILIES, value.browser);
}
export function isConnectionCheckRequest(value: unknown): value is ConnectionCheckRequest {
  return record(value) && only(value, ["officeId"]) && isOfficeId(value.officeId);
}
export function isConnectionCheckGrant(value: unknown): value is ConnectionCheckGrant {
  return record(value) && [value.url, value.speak, value.listen].every(field => typeof field === "string" && field.length > 0)
    && (value.voiceAnswers === null || typeof value.voiceAnswers === "boolean");
}
/** What one of our servers says to the other. Anything unexpected counts as not known. */
export function readVoiceServerState(value: unknown): VoiceServerState {
  if (!record(value) || typeof value.answers !== "boolean") return { answers: null, silentSinceMs: null };
  return { answers: value.answers, silentSinceMs: !value.answers && typeof value.silentSinceMs === "number" ? value.silentSinceMs : null };
}
