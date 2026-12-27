import { useCallback, useEffect, useRef, useState } from "react";
import { COLLECTION_WORDS, LOBBY_PAGE_SIZE_ITEMS, readCollection, type Collection } from "./lobbyCollection";
import { usePatientLoad } from "../entry/usePatientLoad";
import { watchInvitations } from "./invitationRefresh";

const SEARCH_DEBOUNCE_MS = 300;

/** One page of a list in the lobby. It keeps what is known on the screen while it asks again after a failure. */
export function useLobbyCollection<T>(endpoint: string, path: string, key: string, revision?: unknown, extraQuery = "") {
  const [search, setSearchInput] = useState(""), [searched, setSearched] = useState("");
  const [page, setPage] = useState(1);
  const [known, setKnown] = useState<Collection<T>>(null);
  const [reload, setReload] = useState(0);
  const again = useCallback(() => setReload((current) => current + 1), []);
  useEffect(() => { const timer = window.setTimeout(() => setSearched(search), search ? SEARCH_DEBOUNCE_MS : 0); return () => window.clearTimeout(timer); }, [search]);
  const revisions = useRef({ last: revision, count: 0 });
  if (revisions.current.last !== revision) revisions.current = { last: revision, count: revisions.current.count + 1 };
  const { state, tryNow } = usePatientLoad(JSON.stringify([endpoint, path, extraQuery, searched, page, reload, revisions.current.count]), (signal) => readCollection<T>(`${endpoint}${path}`, key, { search: searched, page, extra: extraQuery }, { signal }), (answer) => {
    const lastPage = Math.max(1, Math.ceil(answer.total / LOBBY_PAGE_SIZE_ITEMS));
    if (page > lastPage) setPage(lastPage);
    else setKnown(answer);
  }, COLLECTION_WORDS.notLoaded, path === "/office-invites" ? watchInvitations : undefined);

  return {
    search, setSearch: (value: string) => { setSearchInput(value); setPage(1); },
    page, setPage, items: known?.items ?? [], total: known?.total ?? null, known: known !== null,
    setItems: (change: (items: T[]) => T[]) => setKnown((current) => current && { ...current, items: change(current.items) }),
    loading: state.phase === "loading", error: state.phase === "trouble" ? state.text : null,
    retry: state.phase === "trouble" ? tryNow : again,
  };
}
