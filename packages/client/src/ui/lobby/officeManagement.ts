import { DAILY_REVISION_DAYS, DELETED_OFFICE_UNDO_DAYS } from "@gammyverse/shared";
import { requestJson } from "../entry/plainRequest";

export type ManagedOffice = { id: string; name: string; ownerUsername: string; role: "owner" | "admin" | "user" | "maintainer" };
export type ManagedMember = { username: string; role: "owner" | "admin" | "user"; joinedAt: string | null };
export type OfficeVersion = { id: string; kind: "props" | "map"; itemCount: number; replacedBy: string; replacedAt: string; /** Work that replacedBy could not save because somebody else was faster. It was never what the office showed. */ setAside?: boolean };
export type DeletedOffice = { id: string; name: string; ownerUsername: string; deletedAt: string; removedAt: string };

/** A change that is stored, but that the open office did not hear about. */
export type Stored = { warning?: string };

/** One request to the office API. Failures carry a sentence for people. */
export const officeRequest = requestJson;

export function memberActions(role: ManagedOffice["role"], member: ManagedMember) {
  const leads = role === "owner" || role === "maintainer";
  return { handOver: leads && member.role !== "owner", changeRole: leads && member.role !== "owner", remove: member.role !== "owner" && (leads || role === "admin" && member.role === "user") };
}

/** revokedLinks: share links, one-time links and invitations of other people that ended together with the membership. */
export function removalNotice(username: string, revokedLinks: number): string {
  if (revokedLinks === 0) return `${username} was removed.`;
  const ended = revokedLinks === 1 ? `One open link or invitation to this office no longer works, so that ${username} cannot come back with it. Send a new one` : `${revokedLinks} open links and invitations to this office no longer work, so that ${username} cannot come back with one. Send new ones`;
  return `${username} was removed. ${ended} to people who have not joined yet.`;
}

export const VERSIONS_KEPT_TEXT = `The office as it was before a change: the latest changes, and one version for each day of the last ${DAILY_REVISION_DAYS} days.`;
export const DELETE_OFFICE_TEXT = `Closes this office for everybody. You can bring it back with everything in it for ${DELETED_OFFICE_UNDO_DAYS} days; after that it is removed for good.`;

/** People are named as others see them. Above this number the rest is only counted. */
const NAMED_PEOPLE_COUNT = 5;
/** Who has to leave when the office is deleted. Null when nobody could say it. */
export function insideText(names: readonly string[] | null): string {
  if (names === null) return "It is not known who is inside right now. Everybody inside has to leave.";
  if (names.length === 0) return "Nobody is inside right now.";
  if (names.length === 1) return `${names[0]} is inside now and has to leave.`;
  const more = names.length - NAMED_PEOPLE_COUNT;
  const listed = more > 1 ? [...names.slice(0, NAMED_PEOPLE_COUNT), `${more} others`] : names;
  return `${listed.slice(0, -1).join(", ")} and ${listed.at(-1)} are inside now and have to leave.`;
}
/** The question is there to stop a mistake, not to test capital letters. */
export const confirmsName = (typed: string, name: string) => { const plain = (text: string) => text.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase(); return plain(typed) === plain(name); };

export const MANAGE_WORDS = {
  close: "Close", nameSaved: "Name saved.", linkCopied: "Link copied.", linkNotCopied: "Mark the link and copy it.",
  roleSaved: (username: string, role: "admin" | "user") => role === "admin" ? `${username} is an admin now.` : `${username} is a normal member now.`,
  removeQuestion: (username: string, office: string) => `Take ${username} out of ${office}? This happens at once, also when ${username} is inside. You can invite ${username} again.`,
  lookingInside: "Looking who is inside…",
  typeName: (name: string) => `Type ${name} to confirm.`,
};

const count = (value: number, one: string, many: string) => `${value.toLocaleString("en")} ${value === 1 ? one : many}`;
export function versionTitle(version: OfficeVersion): string {
  return version.kind === "props" ? `Furniture, ${count(version.itemCount, "item", "items")}` : `Map, ${count(version.itemCount, "room", "rooms")}`;
}
/** Whose version this is and when it was put away. */
export function versionOrigin(version: OfficeVersion, when: string): string {
  return version.setAside ? `Kept by ${version.replacedBy}, ${when}. Not used yet.` : `${when}, before a change by ${version.replacedBy}`;
}
export function versionQuestion(version: OfficeVersion): string {
  if (version.setAside) return `Use this ${version.kind === "props" ? "furniture" : "map"}? Everybody in the office sees it at once. What is there now is kept in this list.`;
  return `Put the ${version.kind === "props" ? "furniture" : "map"} back as it was then? Everybody in the office sees it at once. What is there now is kept in this list.`;
}
