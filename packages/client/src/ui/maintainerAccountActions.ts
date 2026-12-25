import { PlainError, requestJson } from "./entry/plainRequest";
import { maintainerGoogleActionPath, maintainerGoogleConfirmText } from "./maintainerGoogleActions";

export type MaintainerAccount = {
  username: string;
  email: string | null;
  googleLinked?: boolean;
  googleEmail?: string | null;
  lastActiveAt: string | null;
  suspendedAt: string | null;
  role: "user" | "maintainer";
};
export type AccountChange = "pause" | "resume" | "maintainer" | "user" | "google" | "email";
type Stored = { suspendedAt?: string | null; user?: { suspendedAt?: string | null }; role?: "user" | "maintainer" };

const FAILED_LABEL = "This did not work. Nothing was changed. Try again.";
/** Every change of an account asks in the same way: it names the person and says what they will notice. */
export const ACCOUNT_CHANGES: Record<AccountChange, { action: string; danger: boolean; question(username: string): string; done(username: string): string }> = {
  pause: { action: "Pause account", danger: true, question: (name) => `Pause the account of ${name}? ${name} leaves every office at once and cannot sign in until you end the pause.`, done: (name) => `The account of ${name} is paused.` },
  resume: { action: "End the pause", danger: false, question: (name) => `End the pause for ${name}? ${name} can sign in again.`, done: (name) => `${name} can sign in again.` },
  maintainer: { action: "Let this person look after GAMVerse", danger: true, question: (name) => `Let ${name} look after GAMVerse? ${name} can then change every account, every office and all switches, and has to sign in again.`, done: (name) => `${name} looks after GAMVerse now and has to sign in again.` },
  user: { action: "Take these rights away", danger: true, question: (name) => `Take the rights to look after GAMVerse away from ${name}? ${name} has to sign in again.`, done: (name) => `${name} is a normal member now and has to sign in again.` },
  google: { action: "Disconnect Google", danger: true, question: (name) => maintainerGoogleConfirmText(name, "google"), done: () => "Google disconnected." },
  email: { action: "Clear email", danger: true, question: (name) => maintainerGoogleConfirmText(name, "email"), done: () => "Email cleared." },
};

/** The two changes that take rights or give them. They come last, as quiet buttons. */
export const accessChanges = (account: MaintainerAccount): AccountChange[] => [account.role === "maintainer" ? "user" : "maintainer", account.suspendedAt ? "resume" : "pause"];

function requestOf(username: string, change: AccountChange): { path: string; method: string; body?: unknown } {
  const base = `/api/maintainer/users/${encodeURIComponent(username)}`;
  if (change === "google" || change === "email") return { path: maintainerGoogleActionPath(username, change), method: "DELETE" };
  if (change === "pause" || change === "resume") return { path: `${base}/suspension`, method: "PATCH", body: { suspended: change === "pause" } };
  return { path: `${base}/role`, method: "PATCH", body: { role: change } };
}

function changed(account: MaintainerAccount, change: AccountChange, stored: Stored): MaintainerAccount {
  switch (change) {
    case "google": return { ...account, googleLinked: false, googleEmail: null };
    case "email": return { ...account, email: null };
    case "pause": return { ...account, suspendedAt: stored.suspendedAt ?? stored.user?.suspendedAt ?? new Date().toISOString() };
    case "resume": return { ...account, suspendedAt: null };
    default: return { ...account, role: change };
  }
}
/** The server may have stored a change and then not reached the open offices. */
const wasStored = (change: AccountChange, stored: Stored) => change === "pause" ? Boolean(stored.suspendedAt ?? stored.user?.suspendedAt) : stored.role === change;

/** `warning` is a change that is stored, with something left to know. Fails when nothing was stored. */
export async function changeAccount(endpoint: string, account: MaintainerAccount, change: AccountChange, fetcher?: typeof fetch): Promise<{ account: MaintainerAccount; text: string; warning: boolean }> {
  const { path, method, body } = requestOf(account.username, change);
  try {
    const stored = await requestJson<Stored>(`${endpoint}${path}`, { method, body, failure: FAILED_LABEL, fetcher });
    return { account: changed(account, change, stored), text: ACCOUNT_CHANGES[change].done(account.username), warning: false };
  } catch (cause) {
    const stored = cause instanceof PlainError ? cause.failure.answer as Stored | undefined : undefined;
    if (!stored || !wasStored(change, stored)) throw cause;
    return { account: changed(account, change, stored), text: (cause as PlainError).message, warning: true };
  }
}
