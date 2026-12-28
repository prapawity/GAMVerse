import { useCallback, useEffect, useRef, useState } from "react";
import { readWave, storedWaves, withWave, type Wave } from "./waves";
/** Personal waves are isolated by office and account before any effect runs. */
export function useWaves(officeId: string, username: string) {
    const owner = officeId + "/" + username;
    const [snapshot, setSnapshot] = useState<{
        owner: string;
        waves: Wave[];
    }>({ owner, waves: [] });
    const latestRef = useRef(snapshot);
    const current = () => latestRef.current.owner === owner ? latestRef.current.waves : [];
    const keep = useCallback((waves: Wave[]) => {
        const next = { owner, waves };
        latestRef.current = next;
        storedWaves(officeId, username).write(waves);
        setSnapshot(next);
    }, [owner, officeId, username]);
    useEffect(() => { const next = { owner, waves: storedWaves(officeId, username).read() }; latestRef.current = next; setSnapshot(next); }, [owner, officeId, username]);
    return {
        waves: snapshot.owner === owner ? snapshot.waves : [],
        receive: (payload: unknown) => { const wave = readWave(payload, Date.now()); if (wave)
            keep(withWave(current(), wave)); return wave !== null; },
        dismiss: (senderUsername: string) => keep(current().filter(wave => wave.senderUsername !== senderUsername)),
    };
}
