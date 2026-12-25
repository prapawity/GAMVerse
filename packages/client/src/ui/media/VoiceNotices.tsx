import { useEffect, useState } from "react";

/** A short hiccup is not worth a message. */
const RECONNECTING_NOTICE_DELAY_MS = 2_000;
/** Sound that may play starts within this time. */
const SOUND_BLOCKED_NOTICE_DELAY_MS = 700;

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
export function VoiceNotices({ reconnecting, onReconnect, soundBlocked, onUnlockSound }: { reconnecting: boolean; onReconnect(): void; soundBlocked: boolean; onUnlockSound(): void }) {
  const showReconnecting = useLasting(reconnecting, RECONNECTING_NOTICE_DELAY_MS);
  const showSoundBlocked = useLasting(soundBlocked, SOUND_BLOCKED_NOTICE_DELAY_MS);
  return <>
    {showSoundBlocked && <div className="office-context-notice" role="status">
      <span>Your browser is holding the sound back.</span><button type="button" onClick={onUnlockSound}>Click to hear the others</button>
    </div>}
    {showReconnecting && <div className="office-context-notice" role="status">
      <span>Voice is reconnecting…</span><button type="button" onClick={onReconnect}>Try now</button>
    </div>}
  </>;
}
