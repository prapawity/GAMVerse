import { duplicateOfficeNames } from "./officeIdentity";
import { LOBBY_PAGE_SIZE_ITEMS } from "./lobbyCollection";

/** From this many offices on a list is worth a search field. */
export const SEARCH_FROM_OFFICES = 6;
/** So much of the number of an office is enough to tell two of the same name apart. */
const NUMBER_SHOWN_CHARACTERS = 8;

export type OfficeRole = "owner" | "admin" | "user" | "maintainer";
/** Who may invite people and look after an office. The server checks it again. */
export const mayRunOffice = (role: OfficeRole): boolean => role !== "user";
/** The field stays while somebody searches, also when little is found. */
export const showsSearch = (total: number | null, search: string): boolean => search !== "" || (total ?? 0) >= SEARCH_FROM_OFFICES;
export const pageCount = (total: number | null): number => Math.max(1, Math.ceil((total ?? 0) / LOBBY_PAGE_SIZE_ITEMS));

/** The number of an office, only where two offices have the same name: nobody else needs it. */
export function officeNumbers(offices: readonly { id: string; name: string }[]): ReadonlyMap<string, string> {
  const twice = duplicateOfficeNames(offices);
  return new Map(offices.filter(({ name }) => twice.has(name.trim().toLowerCase())).map(({ id }) => [id, id.slice(0, NUMBER_SHOWN_CHARACTERS)]));
}
