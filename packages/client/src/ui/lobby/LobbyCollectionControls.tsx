import { WAIT_TEXT } from "../entry/waitText";
import { LOBBY_PAGE_SIZE_ITEMS, rangeText } from "./lobbyCollection";

type Props = {
  label: string;
  search: string;
  setSearch: (value: string) => void;
  page: number;
  setPage: (page: number) => void;
  total: number | null;
  loading: boolean;
};

export function LobbyCollectionSearch({ label, search, setSearch }: Pick<Props, "label" | "search" | "setSearch">) {
  return <div className="lobby-collection-search" role="search" aria-label={`Search ${label}`}>
    <label>Search {label}<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`Search ${label}…`} /></label>
    {search && <button className="lobby-button" type="button" onClick={() => setSearch("")}>Clear</button>}
  </div>;
}

export function LobbyCollectionPagination({ label, page, setPage, total, loading }: Omit<Props, "search" | "setSearch">) {
  const pages = Math.max(1, Math.ceil((total ?? 0) / LOBBY_PAGE_SIZE_ITEMS));
  return <nav className="lobby-collection-pagination" aria-label={`${label} pages`}>
    <span aria-live="polite">{rangeText({ page, total, loading })}</span>
    <div><button className="lobby-button" type="button" disabled={loading || page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
      {total !== null && <span>Page {page} of {pages}</span>}
      <button className="lobby-button" type="button" disabled={loading || page >= pages} onClick={() => setPage(page + 1)}>Next</button></div>
  </nav>;
}

/** The number beside a title. Nothing while it is not known. */
export const CountChip = ({ total }: { total: number | null }) => total === null ? null : <span className="count-chip">{total}</span>;

const WORDS = { nothingLost: "Nothing is lost.", older: "The list below is from before.", retry: "Try again" };
export function LobbyCollectionFeedback({ loading, error, known, retry }: { loading: boolean; error: string | null; known: boolean; retry: () => void }) {
  if (error) return <div className="lobby-collection-error"><p className="entry-problem" role="alert">{error} {known ? WORDS.older : WORDS.nothingLost} {WAIT_TEXT.again}</p><button className="lobby-button" type="button" onClick={retry}>{WORDS.retry}</button></div>;
  if (loading && !known) return <p className="empty-people" role="status">Loading…</p>;
  return null;
}
