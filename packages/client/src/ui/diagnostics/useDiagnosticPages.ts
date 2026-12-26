import { useCallback, useEffect, useRef, useState } from "react";
import { EMPTY_HISTORY, loadEvents, NEWEST_EVENTS, olderEvents, type EventHistory, type EventLocation } from "./diagnosticHistory";
import { EVENTS_PER_PAGE } from "./diagnosticView";

export function useDiagnosticPages(endpoint: string) {
  const [history, setHistory] = useState(EMPTY_HISTORY);
  const [loading, setLoading] = useState(true);
  const [turn, setTurn] = useState(0);
  const controller = useRef<AbortController | null>(null);
  const { batch, index } = history;

  const load = useCallback(async (current: EventHistory, location: EventLocation, lastPage = false, paging = false) => {
    controller.current?.abort();
    const request = new AbortController();
    controller.current = request;
    setLoading(true);
    const result = await loadEvents(endpoint, location, current, request.signal, lastPage);
    if (!result || request.signal.aborted) return;
    setLoading(false);
    setHistory(result);
    if (paging && !result.error) setTurn(count => count + 1);
  }, [endpoint]);

  useEffect(() => {
    void load(EMPTY_HISTORY, NEWEST_EVENTS);
    return () => controller.current?.abort();
  }, [load]);

  function setIndex(position: number) {
    setHistory({ ...history, index: position });
    setTurn(count => count + 1);
  }
  function previous() {
    if (index) setIndex(index - 1);
    else if (batch?.location.previous) void load(history, batch.location.previous, true, true);
  }
  function next() {
    if (!batch) return;
    if ((index + 1) * EVENTS_PER_PAGE < batch.items.length) return setIndex(index + 1);
    const older = olderEvents(batch);
    if (older) void load(history, older, false, true);
  }
  return { ...history, loading, turn, refresh: () => void load(history, NEWEST_EVENTS), next, previous, setIndex };
}
