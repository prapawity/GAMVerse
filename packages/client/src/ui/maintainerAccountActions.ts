import { readCollection } from "./lobby/lobbyCollection";
import { PlainError, requestJson } from "./entry/plainRequest";
import type { PlainKey } from "./words/words";
import { SERVER_THAI } from "./words/serverThai";
import { maintainerGoogleActionPath } from "./maintainerGoogleActions";

export type MaintainerAccount = {
  username: string;
  email: string | null;
  googleLinked?: boolean;
  googleEmail?: string | null;
  lastActiveAt: string | null;
  suspendedAt: string | null;
  role: "user" | "maintainer";
};
/** A confirmed change can move the selected account off the current page. */
export function keepAccountSelection(previous: MaintainerAccount | null, accounts: MaintainerAccount[]): MaintainerAccount | null {
  return previous && (accounts.find((account) => account.username === previous.username) ?? previous);
}

/** Ignore the active filter after an uncertain write. A similar username or an older snapshot is never authoritative. */
export async function readCurrentAccount(endpoint: string, username: string, fetcher?: typeof fetch): Promise<MaintainerAccount | null> {
  try {
    const { items } = await readCollection<MaintainerAccount>(
      endpoint + "/api/maintainer/users",
      "users",
      { search: username, page: 1, extra: "" },
      { fetcher },
    );
    return items.find((account) => account.username === username) ?? null;
  } catch {
    return null;
  }
}

export type AccountChange = "pause" | "resume" | "maintainer" | "user" | "google" | "email";
type Stored = {
  googleLinked?: boolean;
  suspendedAt?: string | null;
  user?: { suspendedAt?: string | null };
  role?: "user" | "maintainer";
};

const FAILED_LABEL = "This did not work. Try again.";
/** Restoring access is the only action here without a warning colour. */
export const accountChangeIsDangerous = (change: AccountChange) => change !== "resume";

/** Keep only recognised user-facing sentences. Re-translate them when the person switches languages. */
function serverReason(error: PlainError): string | null {
  const body = error.failure.answer as { error?: unknown } | undefined;
  return typeof body?.error === "string" && Object.hasOwn(SERVER_THAI, body.error) ? body.error : null;
}

export type AccountProblem = { word: PlainKey; reason?: string; refresh?: boolean };
export function accountProblem(cause: unknown, kind: "change" | "link"): AccountProblem {
  if (!(cause instanceof PlainError)) return { word: "maint.failed" };
  const { kind: failure, status } = cause.failure;
  if (failure === "signedOut") return { word: "plain.signedOut" };
  if (failure === "offline" || failure === "away" || (status !== undefined && status >= 500)) {
    return kind === "link" ? { word: "account.checkLink" } : { word: "account.checkChange", refresh: true };
  }
  const reason = serverReason(cause);
  if (reason) return { word: "maint.failed", reason };
  return { word: status === 403 ? "maint.denied" : "maint.failed" };
}

export async function makeResetLink(endpoint: string, username: string, origin: string, fetcher?: typeof fetch): Promise<string> {
  const url = endpoint + "/api/maintainer/users/" + encodeURIComponent(username) + "/password-reset";
  const { resetPath } = await requestJson<{ resetPath?: string }>(url, { method: "POST", failure: FAILED_LABEL, fetcher });
  if (!resetPath?.startsWith("/reset/")) throw new PlainError(FAILED_LABEL, { kind: "away" });
  return origin + resetPath;
}

/** The two changes that take rights or give them. They come last, as quiet buttons. */
export const accessChanges = (account: MaintainerAccount): AccountChange[] => [
  account.role === "maintainer" ? "user" : "maintainer",
  account.suspendedAt ? "resume" : "pause",
];

function requestOf(username: string, change: AccountChange): { path: string; method: string; body?: unknown } {
  const base = `/api/maintainer/users/${encodeURIComponent(username)}`;
  if (change === "google" || change === "email") return { path: maintainerGoogleActionPath(username, change), method: "DELETE" };
  if (change === "pause" || change === "resume") return { path: `${base}/suspension`, method: "PATCH", body: { suspended: change === "pause" } };
  return { path: `${base}/role`, method: "PATCH", body: { role: change } };
}

function changed(account: MaintainerAccount, change: AccountChange, stored: Stored): MaintainerAccount {
  switch (change) {
    case "google":
      return { ...account, email: null, googleLinked: false, googleEmail: null };
    case "email":
      return { ...account, email: null };
    case "pause":
      return { ...account, suspendedAt: stored.suspendedAt ?? stored.user?.suspendedAt ?? new Date().toISOString() };
    case "resume":
      return { ...account, suspendedAt: null };
    default:
      return { ...account, role: change };
  }
}
/** The server may have stored a change and then not reached the open offices. */
function wasStored(change: AccountChange, stored: Stored): boolean {
  if (change === "google") return stored.googleLinked === false;
  if (change === "pause") return Boolean(stored.suspendedAt ?? stored.user?.suspendedAt);
  return (change === "maintainer" || change === "user") && stored.role === change;
}

/** `warning` is a change that is stored, with something left to know. Fails when nothing was stored. */
export async function changeAccount(
  endpoint: string,
  account: MaintainerAccount,
  change: AccountChange,
  fetcher?: typeof fetch,
): Promise<{ account: MaintainerAccount; warning: boolean; reason?: string }> {
  const { path, method, body } = requestOf(account.username, change);
  try {
    const stored = await requestJson<Stored>(`${endpoint}${path}`, { method, body, failure: FAILED_LABEL, fetcher });
    return { account: changed(account, change, stored), warning: false };
  } catch (cause) {
    if (!(cause instanceof PlainError)) throw cause;
    const stored = cause.failure.answer as Stored | undefined;
    if (!stored || !wasStored(change, stored)) throw cause;
    return { account: changed(account, change, stored), warning: true, reason: serverReason(cause) ?? undefined };
  }
}
