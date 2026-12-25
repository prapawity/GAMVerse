import { DAILY_REVISION_DAYS, DELETED_OFFICE_UNDO_DAYS } from "@gammyverse/shared";

export type ManagedOffice = { id: string; name: string; ownerUsername: string; role: "owner" | "admin" | "user" | "maintainer" };
export type ManagedMember = { username: string; role: "owner" | "admin" | "user"; joinedAt: string | null };
export type OfficeVersion = { id: string; kind: "props" | "map"; itemCount: number; replacedBy: string; replacedAt: string; /** Work that replacedBy could not save because somebody else was faster. It was never what the office showed. */ setAside?: boolean };
export type DeletedOffice = { id: string; name: string; ownerUsername: string; deletedAt: string; removedAt: string };

/** A change that is stored, but that the open office did not hear about. */
export type Stored = { warning?: string };

/** One request to the office API. Failures carry the server's text, or the given one when there is none. */
export async function officeRequest<T>(url: string, options: { method?: string; body?: unknown; failure: string; fetcher?: typeof fetch }): Promise<T> {
  const response = await (options.fetcher ?? fetch)(url, {
    method: options.method ?? "GET", credentials: "include",
    ...(options.body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(options.body) }),
  });
  const result = response.status === 204 ? {} : await response.json().catch(() => ({})) as { error?: string };
  if (!response.ok) throw new Error((result as { error?: string }).error ?? options.failure);
  return result as T;
}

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
