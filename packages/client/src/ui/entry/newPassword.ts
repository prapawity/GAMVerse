import { PASSWORD_MAX_CHARACTERS, PASSWORD_MIN_CHARACTERS } from "@gammyverse/shared";
import { ACCOUNT_WORDS, readAccount } from "./account";
import { plainText, requestJson } from "./plainRequest";

export const PASSWORD_WORDS = {
  notSaved: "Could not save the new password. Try again.",
  notChecked: "Could not check this link. Try again.",
  notSignedOut: "Could not sign the other person out. Try again.",
  current: "Current password", next: "New password",
  before: "Your other devices and browsers will have to sign in again.",
  changed: "Your new password is saved. Your other devices and browsers have to sign in again.",
};
/** How long a link for a new password works. The server decides; this is only for the text. */
export const RESET_LINK_MINUTES = 15;
type Request = { signal?: AbortSignal; fetcher?: typeof fetch };
type Saved<T> = T | { problem: string };

export const passwordProblem = (password: string) => password.length < PASSWORD_MIN_CHARACTERS ? ACCOUNT_WORDS.passwordShort : password.length > PASSWORD_MAX_CHARACTERS ? ACCOUNT_WORDS.passwordLong : null;

/** Whose link it is, or null when it does not work any more. */
export async function readResetLink(endpoint: string, token: string, request: Request = {}): Promise<{ username: string } | null> {
  const answer = await requestJson<{ valid?: unknown; username?: unknown }>(`${endpoint}/auth/password/reset/look`, { method: "POST", body: { token }, failure: PASSWORD_WORDS.notChecked, ...request });
  if (typeof answer.valid !== "boolean") throw new Error(PASSWORD_WORDS.notChecked);
  return answer.valid && typeof answer.username === "string" ? { username: answer.username } : null;
}

async function saved<T>(work: Promise<T>): Promise<Saved<T>> {
  try { return await work; } catch (cause) { return { problem: plainText(cause, PASSWORD_WORDS.notSaved) }; }
}
export const saveResetPassword = (endpoint: string, token: string, password: string, request: Request = {}) =>
  saved(requestJson<{ username?: string }>(`${endpoint}/auth/password/reset`, { method: "POST", body: { token, password }, failure: PASSWORD_WORDS.notSaved, ...request }));
export const changePassword = <User,>(endpoint: string, currentPassword: string, newPassword: string, request: Request = {}) =>
  saved(requestJson<{ user?: User }>(`${endpoint}/auth/password/change`, { method: "POST", body: { currentPassword, newPassword }, failure: PASSWORD_WORDS.notSaved, signIn: true, ...request }));

export type SignInStep = { step: "signIn" } | { step: "otherPerson"; username: string } | { step: "problem"; text: string };
/** After a reset the sign-in form may open only when nobody else is signed in here, or the person ends up in the wrong account. */
export async function stepToSignIn(endpoint: string, username: string, request: Request = {}): Promise<SignInStep> {
  try {
    const { user } = await readAccount<{ username: string }>(endpoint, request);
    return user && user.username !== username ? { step: "otherPerson", username: user.username } : { step: "signIn" };
  } catch (cause) { return { step: "problem", text: plainText(cause, ACCOUNT_WORDS.notLoaded) }; }
}
export async function signOtherPersonOut(endpoint: string, request: Request = {}): Promise<SignInStep> {
  try { await requestJson(`${endpoint}/auth/logout`, { method: "POST", failure: PASSWORD_WORDS.notSignedOut, ...request }); return { step: "signIn" }; }
  catch (cause) { return { step: "problem", text: plainText(cause, PASSWORD_WORDS.notSignedOut) }; }
}

/** Ready to send to the person who looks after GAMVerse. */
export const forgottenPasswordText = (username: string) => `I forgot my password for GAMVerse. ${username.trim() ? `My sign-in name is ${username.trim()}. ` : ""}Please make me a link for a new password.`;
export const whoCanHelp = (contact: string | null) => contact ? `Ask ${contact}.` : "Ask the person who looks after GAMVerse in your team, or the colleague who invited you.";
