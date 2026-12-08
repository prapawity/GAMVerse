import { useCallback, useEffect, useRef, useState } from "react";
import { readOfficeCreationAvailability } from "./officeCreation";

const FEATURE_REFRESH_INTERVAL_MS = 10_000;

/** Lobby clients refresh while open and when returning to the tab; the API remains authoritative. */
export function useOfficeCreationAvailability(endpoint: string, username: string | null, active: boolean) {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const sequence = useRef(0);
  const update = useCallback((value: boolean) => { sequence.current++; setEnabled(value); }, []);
  useEffect(() => {
    setEnabled(null);
    if (!username || !active) return;
    const controller = new AbortController();
    const refresh = () => {
      const current = ++sequence.current;
      void readOfficeCreationAvailability(endpoint, fetch, controller.signal).then(value => {
        if (!controller.signal.aborted && current === sequence.current) setEnabled(value);
      }).catch(() => {
        if (!controller.signal.aborted && current === sequence.current) setEnabled(null);
      });
    };
    refresh();
    const timer = window.setInterval(refresh, FEATURE_REFRESH_INTERVAL_MS);
    window.addEventListener("focus", refresh);
    return () => { controller.abort(); sequence.current++; window.clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, [endpoint, username, active]);
  return { enabled, update };
}
