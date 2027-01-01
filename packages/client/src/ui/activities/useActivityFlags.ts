import { useEffect, useState } from "react";
import type { ActivityFeature } from "@gammyverse/shared";
import { getRealtimeEndpoint } from "../../realtimeEndpoint";
import { readPlatformFeatures } from "../workspace/platformFeatureSwitch";

const RETRY_MS = 15_000;
const closed: Record<ActivityFeature, boolean> = {
  activityRace: false,
  activityChess: false,
  activityBasketball: false,
  activityKart: false,
  activityTennis: false,
  activityBadminton: false,
  activityPingpong: false,
  activityGolf: false,
  activityFootball: false,
};

export function useActivityFlags(room: unknown = true) {
  const [flags, setFlags] = useState(closed);
  useEffect(() => {
    if (!room) return;
    let request: AbortController;
    let retry: ReturnType<typeof setTimeout>;
    const refresh = () => {
      clearTimeout(retry);
      request?.abort();
      request = new AbortController();
      const { signal } = request;
      void readPlatformFeatures(getRealtimeEndpoint(), { signal })
        .then((value) => {
          if (!signal.aborted)
            setFlags({
              activityRace: value.activityRace === true,
              activityChess: value.activityChess === true,
              activityBasketball: value.activityBasketball === true,
              activityKart: value.activityKart === true,
              activityTennis: value.activityTennis === true,
              activityBadminton: value.activityBadminton === true,
              activityPingpong: value.activityPingpong === true,
              activityGolf: value.activityGolf === true,
              activityFootball: value.activityFootball === true,
            });
        })
        .catch(() => {
          if (!signal.aborted) retry = setTimeout(refresh, RETRY_MS);
        });
    };
    refresh();
    window.addEventListener("platform-features-changed", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      request.abort();
      clearTimeout(retry);
      window.removeEventListener("platform-features-changed", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [room]);
  return room ? flags : closed;
}
