import { useEffect, useState } from "react";
import type { Listed } from "../frame";
import type { Activity } from "./activity";

const LOAD_AGAIN_MS = 15_000;
/** Fetch only while history is open. An office change cannot expose the previous office's log. */
export function useActivity(endpoint: string, officeId: string, looking: boolean): Listed<Activity> {
  const owner = endpoint + "/" + officeId;
  const [result, setResult] = useState<{ owner: string; list: Listed<Activity> }>({ owner, list: { state: "loading" } });
  useEffect(() => {
    if (!looking) return;
    let here = true, loading = false;
    const controller = new AbortController();
    const load = async () => {
      if (loading) return;
      loading = true;
      const answer = await fetch(endpoint + "/offices/" + officeId + "/activity", { credentials: "include", signal: controller.signal })
        .then(response => response.ok ? response.json() : null).catch(() => null) as { activities?: Activity[] } | null;
      if (here) setResult(previous => ({ owner, list: answer && Array.isArray(answer.activities) ? { state: "ready", items: answer.activities }
        : previous.owner === owner && previous.list.state === "ready" ? previous.list : { state: "failed" } }));
      loading = false;
    };
    void load();
    const timer = window.setInterval(() => void load(), LOAD_AGAIN_MS);
    return () => { here = false; controller.abort(); window.clearInterval(timer); };
  }, [endpoint, officeId, owner, looking]);
  return result.owner === owner ? result.list : { state: "loading" };
}
