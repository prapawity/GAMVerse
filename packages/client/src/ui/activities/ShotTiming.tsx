import { useEffect, useState, type RefObject } from "react";
import { useWords } from "../words/useWords";
import { shotMeter } from "./basketballAim";

const METER_INTERVAL_MS = 32;

export function ShotTiming({ target, start }: { target?: number; start: RefObject<number | null> }) {
  const say = useWords();
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const id = setInterval(() => {
      setElapsed(start.current === null ? 0 : performance.now() - start.current);
    }, METER_INTERVAL_MS);
    return () => clearInterval(id);
  }, [start]);
  if (target === undefined) return <span>{say("game.adjustRange")}</span>;
  const { cue, cursor, start: left, end } = shotMeter(target, elapsed);
  return <>
    <span>{say(cue === "release" ? "game.release" : cue === "late" ? "game.late" : "game.hold")} · Space</span>
    <span className="activity-charge" aria-hidden="true" data-cue={cue}>
      <span style={{ left: left * 100 + "%", width: (end - left) * 100 + "%" }} />
      <i style={{ left: cursor * 100 + "%" }} />
    </span>
  </>;
}
