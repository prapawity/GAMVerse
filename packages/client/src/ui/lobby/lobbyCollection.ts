import { wordsNow } from "../words/wordsNow";
import { requestJson } from "../entry/plainRequest";

export const LOBBY_PAGE_SIZE_ITEMS = 12;
export const COLLECTION_WORDS = wordsNow({ notLoaded: "lobby.listNotLoaded" });
/** `items` null: nothing is known yet. An unknown number is never shown as 0. */
export type Collection<T> = { items: T[]; total: number } | null;

export async function readCollection<T>(url: string, key: string, query: { search: string; page: number; extra: string }, request: { signal?: AbortSignal; fetcher?: typeof fetch } = {}): Promise<{ items: T[]; total: number }> {
  const params = new URLSearchParams(query.extra);
  params.set("search", query.search.trim());
  params.set("page", String(query.page));
  params.set("pageSize", String(LOBBY_PAGE_SIZE_ITEMS));
  const answer = await requestJson<Record<string, unknown>>(`${url}?${params}`, { failure: COLLECTION_WORDS.notLoaded, ...request });
  if (!Array.isArray(answer[key]) || typeof answer.total !== "number") throw new Error(COLLECTION_WORDS.notLoaded);
  return { items: answer[key] as T[], total: answer.total };
}

/** The line under a list. It says that the number is not known instead of "0 results". */
export function rangeText({ page, total, loading }: { page: number; total: number | null; loading: boolean }): string {
  if (total === null) return loading ? "Loading…" : "Not known right now";
  if (total === 0) return "0 results";
  return `${(page - 1) * LOBBY_PAGE_SIZE_ITEMS + 1}–${Math.min(page * LOBBY_PAGE_SIZE_ITEMS, total)} of ${total}`;
}
