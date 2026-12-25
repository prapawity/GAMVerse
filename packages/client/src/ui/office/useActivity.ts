import { useEffect, useState } from "react";
import type { Listed } from "../frame";
import type { Activity } from "./activity";

const LOAD_AGAIN_MS = 15_000;
/** The last 24 hours of the office, while somebody reads them. */
export function useActivity(endpoint: string, officeId: string, looking: boolean): Listed<Activity> {
  const [list, setList] = useState<Listed<Activity>>({ state: "loading" });
  useEffect(() => {
    if (!looking) return;
    let here = true;
    const load = async () => {
      const answer = await fetch(`${endpoint}/offices/${officeId}/activity`, { credentials: "include" }).then((response) => response.ok ? response.json() : null).catch(() => null) as { activities?: Activity[] } | null;
      if (here) setList((now) => answer ? { state: "ready", items: answer.activities ?? [] } : now.state === "ready" ? now : { state: "failed" });
    };
    void load();
    const timer = window.setInterval(() => void load(), LOAD_AGAIN_MS);
    return () => { here = false; window.clearInterval(timer); };
  }, [endpoint, officeId, looking]);
  return list;
}
