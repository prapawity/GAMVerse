import { useEffect, useState } from "react";
import { TEMPLATE_SPORT_ASSETS } from "@gammyverse/shared";
import { getRealtimeEndpoint } from "../../realtimeEndpoint";
import { readPlatformFeatures } from "./platformFeatureSwitch";
import { disabledTemplateSports } from "./templateSportsFeatures";

const FEATURE_READ_TIMEOUT_MS = 8_000;
export function useTemplateSportsFeatures(open: boolean) {
  const [state, setState] = useState<{ ready: boolean; disabledActivityAssets: readonly string[] }>({ ready: false, disabledActivityAssets: TEMPLATE_SPORT_ASSETS });
  useEffect(() => {
    if (!open) return;
    let request: AbortController;
    let disposed = false;
    const refresh = () => {
      request?.abort();
      request = new AbortController();
      const controller = request, { signal } = controller;
      setState(current => ({ ...current, ready: false }));
      const timeout = window.setTimeout(() => controller.abort(), FEATURE_READ_TIMEOUT_MS);
      void readPlatformFeatures(getRealtimeEndpoint(), { signal }).then(features => {
        if (!disposed && !signal.aborted) setState({ ready: true, disabledActivityAssets: disabledTemplateSports(features) });
      }).catch(() => {
        if (!disposed && request.signal === signal) setState({ ready: true, disabledActivityAssets: TEMPLATE_SPORT_ASSETS });
      }).finally(() => clearTimeout(timeout));
    };
    refresh();
    window.addEventListener("platform-features-changed", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      disposed = true;
      request.abort();
      window.removeEventListener("platform-features-changed", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [open]);
  return state;
}
