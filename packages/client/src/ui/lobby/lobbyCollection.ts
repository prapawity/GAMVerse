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
