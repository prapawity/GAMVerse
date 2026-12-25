import { useMemo, useRef, useState } from "react";
import { sameAir, type AirSwitch, type OnAir } from "./onAir";

/** Joins the line to everybody (SpotlightSession) with the one mic, camera and share button of the frame. */
export function useOnAir() {
  const [air, setAir] = useState<OnAir | null>(null), session = useRef<AirSwitch | null>(null);
  const line = useMemo(() => ({
    tell: (next: OnAir | null) => setAir((now) => sameAir(now, next) ? now : next),
    bind: (next: AirSwitch | null) => { session.current = next; },
    send: ((source, on) => session.current?.(source, on)) as AirSwitch,
  }), []);
  return { air, line };
}
export type AirLine = ReturnType<typeof useOnAir>["line"];
