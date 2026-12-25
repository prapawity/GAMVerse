import { serverText } from "../words/serverText";
import { normalizeAccountUsername } from "@gammyverse/shared";
import { ACCOUNT_WORDS } from "../entry/account";
import { REQUEST_LIMIT_MS, plainText } from "../entry/plainRequest";
import { requestSignal } from "../entry/requestSignal";

export type CompleteSignupResult =
  | { kind: "ok"; user: unknown }
  | { kind: "invalid-username"; message: string }
  | { kind: "username-taken"; message: string }
  | { kind: "expired"; message: string }
  | { kind: "error"; message: string };

const NOT_FINISHED = "Could not create your account. Try again.";
const EXPIRED = "This sign-up link is invalid or expired. Start again from sign-in.";
/** The server answers 400 for both a bad token and a bad username; only the token message ends the flow. */
const SERVER_EXPIRED_PATTERN = /invalid or expired/i;

/** Validates the username with the shared normaliser, then maps the server reply to a UI outcome. */
export async function completeGoogleSignup(endpoint: string, pendingToken: string, rawUsername: string, displayName: string, fetcher: typeof fetch = fetch): Promise<CompleteSignupResult> {
  const username = normalizeAccountUsername(rawUsername);
  if (!username) return { kind: "invalid-username", message: ACCOUNT_WORDS.signInNameRule };
  const limited = requestSignal(REQUEST_LIMIT_MS);
  let response: Response;
  try {
    response = await fetcher(`${endpoint}/auth/google/complete`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pendingToken, username, displayName }), signal: limited.signal });
  } catch (cause) {
    limited.done();
    return { kind: "error", message: plainText(cause, NOT_FINISHED) };
  }
  const body = await response.json().catch(() => ({})) as { user?: unknown; error?: string };
  limited.done();
  if (response.ok && body.user) return { kind: "ok", user: body.user };
  if (response.status === 409) return { kind: "username-taken", message: serverText(body.error ?? "This sign-in name is not free. Choose another one.") };
  if (response.status === 400) {
    if (typeof body.error === "string" && !SERVER_EXPIRED_PATTERN.test(body.error)) return { kind: "invalid-username", message: serverText(body.error) };
    return { kind: "expired", message: serverText(body.error ?? EXPIRED) };
  }
  return { kind: "error", message: serverText(body.error ?? NOT_FINISHED) };
}
