import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { FeatherIcon } from "../FeatherIcon";
import { readWave, shownWaves, storedWaves, WAVE_WORDS, withWave, type Wave } from "./waves";

/** Waves of others. They stay until this person has looked at them, however long the status lasts. */
export function useWaves(officeId: string, username: string) {
  const [waves, setWaves] = useState<Wave[]>([]);
  const latestRef = useRef(waves);
  const keep = useCallback((next: Wave[]) => { latestRef.current = next; storedWaves(officeId, username).write(next); setWaves(next); }, [officeId, username]);
  useEffect(() => { latestRef.current = storedWaves(officeId, username).read(); setWaves(latestRef.current); }, [officeId, username]);
  return {
    waves,
    receive: (payload: unknown) => { const wave = readWave(payload, Date.now()); if (wave) keep(withWave(latestRef.current, wave)); return wave !== null; },
    dismiss: (senderUsername: string) => keep(latestRef.current.filter((wave) => wave.senderUsername !== senderUsername)),
  };
}

/** `children`: other news for this person, which stand above the waves in the same place. */
export function WaveAlerts({ children, waves, busy, sessionOf, onWalk, onDismiss }: { children?: ReactNode; waves: readonly Wave[]; busy: boolean; /** The person's session while they are in the office; it changes when they come back. */ sessionOf(username: string): string | null; onWalk(sessionId: string): void; onDismiss(username: string): void }) {
  const { shown, more } = shownWaves(waves, busy);
  return <div className="social-alert-stack wave-alert-stack" role="region" aria-label={WAVE_WORDS.region}>
    {children}
    {shown.map((wave) => {
      const session = sessionOf(wave.senderUsername);
      return <div className="social-alert wave-alert" key={wave.senderUsername} role="status">
        <span className="social-alert-icon wave-hand" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M8 12V5a1.7 1.7 0 0 1 3.4 0v5-6a1.7 1.7 0 0 1 3.4 0v6-4a1.7 1.7 0 0 1 3.4 0v7l.8-1.8a1.8 1.8 0 0 1 3.3 1.4l-2.2 5.5A6 6 0 0 1 14 21h-1.5a6 6 0 0 1-4.2-1.7L4 15a1.8 1.8 0 0 1 2.5-2.6L8 14"/></svg></span>
        <span className="social-alert-copy"><strong>{WAVE_WORDS.waved(wave.senderName)}</strong><small>{WAVE_WORDS.when(wave.at)}{session ? "" : `. ${WAVE_WORDS.gone}`}</small></span>
        {session && <button type="button" className="social-alert-walk" aria-label={WAVE_WORDS.walkTo(wave.senderName)} title={WAVE_WORDS.walkTo(wave.senderName)} onClick={() => { onWalk(session); onDismiss(wave.senderUsername); }}>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 4v6h6M4 10a8 8 0 1 1 2 8"/><path d="m12 16 4-4-4-4m4 4H9"/></svg>
        </button>}
        <button type="button" className="social-alert-close" aria-label={WAVE_WORDS.close} title={WAVE_WORDS.close} onClick={() => onDismiss(wave.senderUsername)}><FeatherIcon name="close" size={16} /></button>
      </div>;
    })}
    {more > 0 && <p className="social-alert" role="status">{WAVE_WORDS.more(more)}</p>}
  </div>;
}
