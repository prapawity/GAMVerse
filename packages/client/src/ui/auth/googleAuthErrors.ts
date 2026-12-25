import { sayNow } from "../words/sayNow";

export const GOOGLE_ERROR_PARAM = "error";

const MESSAGES = {
  google_denied: "google.denied", google_failed: "google.failed", google_conflict: "google.conflict", google_paused: "google.paused", google_disabled: "google.disabled", google_registration_closed: "google.closed", google_rate_limited: "google.often",
} as const;

/** What to say for a `?error=` code from the Google callback, or null when the code is not ours. */
export function googleErrorMessage(code: unknown): string | null {
  return typeof code === "string" && Object.hasOwn(MESSAGES, code) ? sayNow(MESSAGES[code as keyof typeof MESSAGES]) : null;
}

/** Reads the Google error code from a query string and returns the message plus the URL with that parameter removed. */
export function readGoogleErrorFromSearch(search: string): { message: string | null; cleanedSearch: string } {
  const params = new URLSearchParams(search);
  const message = googleErrorMessage(params.get(GOOGLE_ERROR_PARAM));
  if (message === null) return { message: null, cleanedSearch: search };
  params.delete(GOOGLE_ERROR_PARAM);
  const rest = params.toString();
  return { message, cleanedSearch: rest ? `?${rest}` : "" };
}
