import { triesAgain, type ConnectionEnd } from "../connection/officeRejoin";
import { serverText } from "../words/serverText";
import { sayNow } from "../words/sayNow";
import type { Say } from "../words/words";
import { isKnownAppRoute } from "../workspace/defaultAppRoute";

/** Everything that a person who did not get where they wanted should know. */
export const ENTRY_NOTICES = ["removed", "deleted", "notInvited", "deadLink", "incompleteLink", "incompleteOffice", "unknownAddress", "maintainersOnly", "paused", "signedOut", "otherPassword", "officeDeleted"] as const;
export type EntryNoticeKind = (typeof ENTRY_NOTICES)[number];
/** One sentence what happened, one what to do. */
export const noticeWords = (say: Say, kind: EntryNoticeKind): readonly [what: string, next: string] => [say(`notice.${kind}.what`), say(`notice.${kind}.next`)];
/** `more` is an extra sentence, `copy` a text that the person can send to somebody. */
export type EntryNotice = { kind: EntryNoticeKind; more?: string; copy?: string; title?: string };

/** Names the person, never the office: the address may come from anywhere. */
export const inviteRequestText = (username: string, address: string) => sayNow("notice.request", { name: username, address });

/** Why an address was replaced by the start page. Null when the address is fine. */
export function noticeForAddress(path: string): EntryNotice | null {
  if (isKnownAppRoute(path)) return null;
  const first = path.split("/")[1]?.toLowerCase();
  if (first === "join" || first === "share") return { kind: "incompleteLink" };
  if (first === "office" || first === "meeting") return { kind: "incompleteOffice" };
  if (first === "reset") return { kind: "incompleteLink", title: sayNow("notice.incompletePassword.what") };
  return { kind: "unknownAddress" };
}

/**
 * What the start page says after the line to the office ended for good. Null when the person stays at the office, which
 * says it itself. A refused first entry has a reason of its own from the server.
 */
export function noticeAfterLoss(end: ConnectionEnd, wasInside: boolean, message?: string): EntryNotice | null {
  if (triesAgain(end) || end === "elsewhere" || end === "left") return null;
  if (end === "signIn") return { kind: "signedOut" };
  if (end === "deleted") return { kind: "deleted" };
  return { kind: "removed", ...(!wasInside && message ? { title: serverText(message) } : {}) };
}
