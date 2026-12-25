import { ENTRY_REFUSAL, normalizeAccountUsername, normalizeDisplayName, PASSWORD_MAX_CHARACTERS, PASSWORD_MIN_CHARACTERS, USERNAME_RULE_TEXT } from "@gammyverse/shared";
import type { AuthMode } from "../auth/authMode";
import { PlainError, plainText, requestJson } from "./plainRequest";

export const ACCOUNT_WORDS = {
  notLoaded: "Could not open your account. Try again.",
  notSignedIn: "Could not sign you in. Try again.",
  nameMissing: "Write the name that your colleagues should see.",
  signInNameMissing: "Write your sign-in name.",
  signInNameRule: USERNAME_RULE_TEXT,
  passwordMissing: "Write your password.",
  passwordShort: `This password is too short. Take at least ${PASSWORD_MIN_CHARACTERS} characters.`,
  passwordLong: `This password is too long. Take at most ${PASSWORD_MAX_CHARACTERS} characters.`,
  passwordRule: `At least ${PASSWORD_MIN_CHARACTERS} characters.`,
};
type Request = { signal?: AbortSignal; fetcher?: typeof fetch };

/** Only the server's clear "no" (401) means signed out. Every other failure is thrown, so that it is tried again. */
export async function readAccount<User>(endpoint: string, request: Request = {}): Promise<{ user: User } | { user: null; paused: boolean }> {
  try {
    const { user } = await requestJson<{ user?: User }>(`${endpoint}/auth/me`, { failure: ACCOUNT_WORDS.notLoaded, ...request });
    if (!user) throw new Error(ACCOUNT_WORDS.notLoaded);
    return { user };
  } catch (cause) {
    if (cause instanceof PlainError && cause.failure.kind === "signedOut") return { user: null, paused: cause.failure.reason === ENTRY_REFUSAL.paused };
    throw cause;
  }
}

export type AuthSubmission = { mode: AuthMode; username: string; password: string; displayName: string };
export type AuthOutcome<User> = { user: User } | { problem: string; suggestion?: string };

/** What is missing, said in our own words before anything is sent. The server checks the same rules. */
export function submissionProblem({ mode, username, password, displayName }: AuthSubmission): { field: "displayName" | "username" | "password"; text: string } | null {
  if (mode === "login") return !username.trim() ? { field: "username", text: ACCOUNT_WORDS.signInNameMissing } : !password ? { field: "password", text: ACCOUNT_WORDS.passwordMissing } : null;
  if (!normalizeDisplayName(displayName)) return { field: "displayName", text: ACCOUNT_WORDS.nameMissing };
  if (!normalizeAccountUsername(username)) return { field: "username", text: ACCOUNT_WORDS.signInNameRule };
  return password.length < PASSWORD_MIN_CHARACTERS ? { field: "password", text: ACCOUNT_WORDS.passwordShort } : null;
}

/** One door for everybody. People who look after GAMVerse get their rights from the server. */
export async function submitAccount<User>(endpoint: string, { mode, username, password, displayName }: AuthSubmission, request: Request = {}): Promise<AuthOutcome<User>> {
  try {
    const { user } = await requestJson<{ user?: User }>(`${endpoint}/auth/${mode}`, { method: "POST", body: { username, password, ...(mode === "register" ? { displayName } : {}) }, failure: ACCOUNT_WORDS.notSignedIn, signIn: true, ...request });
    return user ? { user } : { problem: ACCOUNT_WORDS.notSignedIn };
  } catch (cause) {
    const suggestion = cause instanceof PlainError ? cause.failure.suggestion : undefined;
    return { problem: plainText(cause, ACCOUNT_WORDS.notSignedIn), ...(suggestion ? { suggestion } : {}) };
  }
}
