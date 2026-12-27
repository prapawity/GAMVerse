import { DAILY_REVISION_DAYS, DELETED_OFFICE_UNDO_DAYS } from "@gammyverse/shared";
import { sayNow } from "../words/sayNow";
import { requestJson } from "../entry/plainRequest";

export type ManagedOffice = { id: string; name: string; ownerUsername: string; role: "owner" | "admin" | "user" | "maintainer" };
export type ManagedMember = { username: string; displayName?: string; role: "owner" | "admin" | "user"; joinedAt: string | null };
export type OfficeVersion = { id: string; kind: "props" | "map"; itemCount: number; replacedBy: string; replacedAt: string; /** Work that replacedBy could not save because somebody else was faster. It was never what the office showed. */ setAside?: boolean };
export type DeletedOffice = { id: string; name: string; ownerUsername: string; deletedAt: string; removedAt: string };

/** A change that is stored, but that the open office did not hear about. */
export type Stored = { warning?: string };

/** One request to the office API. Failures carry a sentence for people. */
export const officeRequest = requestJson;

/** Display names can be shared. Keep the sign-in name in confirmation questions too. */
export function memberIdentity({ username, displayName }: Pick<ManagedMember, "username" | "displayName">) {
  const name = displayName?.trim() || username;
  const distinct = name !== username;
  return { name, signIn: distinct ? username : null, label: distinct ? `${name} (${username})` : name };
}

export function memberActions(role: ManagedOffice["role"], member: ManagedMember) {
  const leads = role === "owner" || role === "maintainer";
  return { handOver: leads && member.role !== "owner", changeRole: leads && member.role !== "owner", remove: member.role !== "owner" && (leads || role === "admin" && member.role === "user") };
}

/** revokedLinks: share links, one-time links and invitations of other people that ended together with the membership. */
export function removalNotice(username: string, revokedLinks: number): string {
  const removed = sayNow("manage.removed", { name: username });
  return revokedLinks === 0 ? removed : `${removed} ${sayNow("manage.linksEnded", { count: revokedLinks, name: username })}`;
}

export const versionsKeptText = () => sayNow("manage.versionsKept", { days: DAILY_REVISION_DAYS });
export const deleteOfficeText = () => sayNow("manage.deleteHelp", { days: DELETED_OFFICE_UNDO_DAYS });

/** People are named as others see them. Above this number the rest is only counted. */
const NAMED_PEOPLE_COUNT = 5;
/** Who has to leave when the office is deleted. Null when nobody could say it. */
export function insideText(names: readonly string[] | null): string {
  if (names === null) return sayNow("manage.insideUnknown");
  if (names.length === 0) return sayNow("manage.insideNobody");
  if (names.length === 1) return sayNow("manage.insideOne", { name: names[0]! });
  const more = names.length - NAMED_PEOPLE_COUNT, listed = more > 1 ? [...names.slice(0, NAMED_PEOPLE_COUNT), sayNow("manage.others", { number: more })] : names;
  return sayNow("manage.insideMany", { names: sayNow("editor.and", { first: listed.slice(0, -1).join(", "), last: listed.at(-1)! }) });
}
/** The question is there to stop a mistake, not to test capital letters. */
export const confirmsName = (typed: string, name: string) => { const plain = (text: string) => text.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase(); return plain(typed) === plain(name); };

export function versionTitle({ kind, itemCount }: OfficeVersion): string {
  return sayNow(kind === "props" ? "manage.furniture" : "manage.map", { count: itemCount });
}
/** Whose version this is and when it was put away. */
export function versionOrigin(version: OfficeVersion, when: string): string {
  return sayNow(version.setAside ? "manage.keptBy" : "manage.before", { name: version.replacedBy, when });
}
export const versionQuestion = (version: OfficeVersion): string => sayNow(version.setAside ? "manage.useAsk" : "manage.backAsk");
