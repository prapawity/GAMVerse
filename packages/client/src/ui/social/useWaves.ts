import { useCallback, useEffect, useRef, useState } from "react";
import { readWave, storedWaves, withWave, type Wave } from "./waves";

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
