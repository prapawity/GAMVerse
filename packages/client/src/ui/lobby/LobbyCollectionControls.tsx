import { Button, SearchField } from "../kit";
import { IconButton } from "../kit/IconButton";
import { collectionRange } from "../maintainer/maintainerView";
import { serverText } from "../words/serverText";
import { useWords } from "../words/useWords";
import { LOBBY_PAGE_SIZE_ITEMS } from "./lobbyCollection";

type Props = {
  label: string;
  search: string;
  setSearch(value: string): void;
  page: number;
  setPage(page: number): void;
  total: number | null;
  loading: boolean;
};
export function LobbyCollectionSearch({
  label,
  search,
  setSearch,
}: Pick<Props, "label" | "search" | "setSearch">) {
  const say = useWords();
  return (
    <div
      className="mw-search"
      role="search"
      aria-label={say("maint.search", { kind: label })}
    >
      <SearchField
        label={say("maint.search", { kind: label })}
        value={search}
        onChange={setSearch}
      />
    </div>
  );
}
export function LobbyCollectionPagination({
  label,
  page,
  setPage,
  total,
  loading,
}: Omit<Props, "search" | "setSearch">) {
  const say = useWords(),
    pages = Math.max(1, Math.ceil((total ?? 0) / LOBBY_PAGE_SIZE_ITEMS));
  const range = collectionRange(say, page, total, loading);
  return (
    <nav
      className="mw-pagination"
      aria-label={say("maint.pages", { kind: label })}
    >
      <span aria-live="polite">{range}</span>
      {pages > 1 && <div className="mw-actions">
        <IconButton
          icon="left"
          word={say("pages.previous")}
          busy={loading}
          stopped={page <= 1}
          onPress={() => setPage(page - 1)}
        />
        {total !== null && (
          <span>{say("pages.page", { page, all: pages })}</span>
        )}
        <IconButton
          icon="right"
          word={say("pages.next")}
          busy={loading}
          stopped={page >= pages}
          onPress={() => setPage(page + 1)}
        />
      </div>}
    </nav>
  );
}
export const CountChip = ({ total }: { total: number | null }) =>
  total === null ? null : <span className="mw-count">{total}</span>;
export function LobbyCollectionFeedback({
  loading,
  error,
  known,
  retry,
}: {
  loading: boolean;
  error: string | null;
  known: boolean;
  retry(): void;
}) {
  const say = useWords();
  if (error)
    return (
      <div className="mw-feedback" role="alert">
        <p>
          {serverText(error)} {say("maint.listRetry")}{" "}
          {known && say("maint.listBefore")}
        </p>
        <Button word={say("maint.retry")} onPress={retry} />
      </div>
    );
  return loading && !known ? <p role="status">{say("maint.loading")}</p> : null;
}
