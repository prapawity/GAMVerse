import { getInviteRouteToken, getOfficeShareRouteToken } from "../workspace/officeEntryLink";
import { isKnownAppRoute } from "../workspace/defaultAppRoute";

/** Everything that a person who did not get where they wanted should know. One sentence what happened, one what to do. */
export const ENTRY_NOTICE_WORDS = {
  removed: ["You are no longer in this office.", "If this is a mistake, ask the owner of the office."],
  deleted: ["The owner deleted this office.", "Your other offices are below."],
  notInvited: ["You cannot open this office yet.", "Somebody in the office has to invite you. Send them this request."],
  deadLink: ["This invitation link no longer works.", "Ask the person who invited you for a new one."],
  incompleteLink: ["This invitation link is not complete.", "Open it again from the message, or ask for a new one."],
  incompleteOffice: ["This office address is not complete.", "Choose your office here, or ask a colleague for the address."],
  unknownAddress: ["This page does not exist.", "You are on the start page now."],
  maintainersOnly: ["That page is for the people who look after GAMVerse.", "You are still signed in. Your offices are below."],
  paused: ["This account is paused.", "Ask the person who looks after GAMVerse."],
  signedOut: ["Your sign-in has ended.", "Sign in again to go on."],
  otherPassword: ["Your sign-in has changed.", "Sign in with your new password."],
  officeDeleted: ["The office is deleted.", "You can bring it back under Recently deleted."],
} as const;
export type EntryNoticeKind = keyof typeof ENTRY_NOTICE_WORDS;
/** `more` is an extra sentence, `copy` a text that the person can send to somebody. */
export type EntryNotice = { kind: EntryNoticeKind; more?: string; copy?: string; title?: string };
export const NOTICE_BUTTONS = { close: "OK", copy: "Copy the request", copied: "Copied. Send it to a colleague in the office.", notCopied: "Mark the text above and copy it." };

/** Names the person, never the office: the address may come from anywhere. */
export const inviteRequestText = (username: string, address: string) => `Please invite me to the office in GAMVerse. My sign-in name is ${username}. The address I have: ${address}`;

/** Why an address was replaced by the start page. Null when the address is fine. */
export function noticeForAddress(path: string): EntryNotice | null {
  if (isKnownAppRoute(path)) return null;
  const first = path.split("/")[1]?.toLowerCase();
  if (first === "join" || first === "share") return { kind: "incompleteLink" };
  if (first === "office" || first === "meeting") return { kind: "incompleteOffice" };
  if (first === "reset") return { kind: "incompleteLink", title: "This link for a new password is not complete." };
  return { kind: "unknownAddress" };
}

/** After losing the office for good. A refused first entry has a reason of its own from the server. */
export function goneNotice(end: "access" | "deleted", wasInside: boolean, message?: string): EntryNotice {
  if (end === "deleted") return { kind: "deleted" };
  return { kind: "removed", ...(!wasInside && message ? { title: message } : {}) };
}

export type EntryLink = { kind: "join" | "share"; token: string };
export function entryLinkOf(path: string): EntryLink | null {
  const join = getInviteRouteToken(path), share = getOfficeShareRouteToken(path);
  return share ? { kind: "share", token: share } : join ? { kind: "join", token: join } : null;
}
