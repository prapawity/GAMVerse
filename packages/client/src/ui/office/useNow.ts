import { useEffect, useState } from "react";

const MINUTE_MS = 60_000, SECOND_MS = 1_000;
/** The time now: a new one at the beginning of every minute, or every second while somebody counts seconds. */
export function useNow(seconds: boolean): number {
  const [nowMs, setNowMs] = useState(Date.now);
  useEffect(() => {
    setNowMs(Date.now());
    const every = seconds ? SECOND_MS : MINUTE_MS;
    let timer = window.setTimeout(function tick() { setNowMs(Date.now()); timer = window.setTimeout(tick, every - (Date.now() % every)); }, every - (Date.now() % every));
    return () => window.clearTimeout(timer);
  }, [seconds]);
  return nowMs;
}
