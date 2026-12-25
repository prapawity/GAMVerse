import { useEffect, useState } from "react";

/** A short hiccup is not worth a message. */
const RECONNECTING_NOTICE_DELAY_MS = 2_000;

function useLasting(active: boolean, delayMs: number): boolean {
  const [lasting, setLasting] = useState(false);
  useEffect(() => {
    setLasting(false);
    if (!active) return;
    const timer = window.setTimeout(() => setLasting(true), delayMs);
    return () => window.clearTimeout(timer);
  }, [active, delayMs]);
  return active && lasting;
}

/** What is wrong with voice right now. These stay until the problem is gone. */
export function VoiceNotices({ reconnecting, onReconnect }: { reconnecting: boolean; onReconnect(): void }) {
  const showReconnecting = useLasting(reconnecting, RECONNECTING_NOTICE_DELAY_MS);
  return <>
    {showReconnecting && <div className="office-context-notice" role="status">
      <span>Voice is reconnecting…</span><button type="button" onClick={onReconnect}>Try now</button>
    </div>}
  </>;
}
