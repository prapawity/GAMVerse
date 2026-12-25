import { isEntryLink, type EntryLink } from "@gammyverse/shared";
import { wordsNow } from "../words/wordsNow";
import { requestJson } from "../entry/plainRequest";

const WORDS = wordsNow({ notTaken: "lobby.linkFailed" });

/** The invitation in an address. Null when there is none, or when it cannot be complete. */
export function entryLinkOf(path: string): EntryLink | null {
  const [, kind, token] = path.match(/^\/(join|share)\/([^/]+)\/?$/) ?? [], link = { kind, token };
  return isEntryLink(link) ? link : null;
}
type Request = { signal?: AbortSignal; fetcher?: typeof fetch };

/** Called only after account authentication; URL/history changes belong to the coordinator. */
export async function acceptOfficeEntryLink(endpoint: string, path: string, request: Request = {}): Promise<string | null> {
  const link = entryLinkOf(path);
  if (!link) return null;
  const { officeId } = await requestJson<{ officeId?: unknown }>(`${endpoint}${link.kind === "share" ? "/office-invites/share-links/accept" : "/office-invites/accept"}`, { method: "POST", body: { token: link.token }, failure: WORDS.notTaken, ...request });
  if (typeof officeId !== "string" || officeId.length === 0) throw new Error(WORDS.notTaken);
  return officeId;
}

/** Accept a username-targeted invite when its recipient follows a direct office URL. */
export async function acceptPendingOfficeInvite(endpoint: string, officeId: string, invites: readonly { id: string; officeId: string }[], request: Request = {}): Promise<boolean> {
  const invite = invites.find((item) => item.officeId === officeId);
  if (!invite) return false;
  await requestJson(`${endpoint}/office-invites/accept`, { method: "POST", body: { inviteId: invite.id }, failure: WORDS.notTaken, ...request });
  return true;
}
