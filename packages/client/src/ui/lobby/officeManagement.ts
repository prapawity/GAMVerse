export type ManagedOffice = { id: string; name: string; ownerUsername: string; role: "owner" | "admin" | "user" | "maintainer" };
export type ManagedMember = { username: string; role: "owner" | "admin" | "user"; joinedAt: string | null };
export type OfficeVersion = { id: string; kind: "props" | "map"; itemCount: number; replacedBy: string; replacedAt: string };
export type DeletedOffice = { id: string; name: string; ownerUsername: string; deletedAt: string; removedAt: string };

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

export function removalNotice(username: string, revokedShareLinks: number): string {
  if (revokedShareLinks === 0) return `${username} was removed.`;
  return `${username} was removed. ${revokedShareLinks === 1 ? "The share link of this office no longer works" : "The share links of this office no longer work"}, so that they cannot come back with it. Share the office again to get a new link.`;
}

const count = (value: number, one: string, many: string) => `${value.toLocaleString("en")} ${value === 1 ? one : many}`;
export function versionTitle(version: OfficeVersion): string {
  return version.kind === "props" ? `Furniture, ${count(version.itemCount, "item", "items")}` : `Map, ${count(version.itemCount, "room", "rooms")}`;
}
export function versionQuestion(version: OfficeVersion): string {
  return `Put the ${version.kind === "props" ? "furniture" : "map"} back as it was then? Everybody in the office sees it at once. What is there now is kept in this list.`;
}
