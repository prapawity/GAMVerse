import { useEffect, useRef } from "react";
import { NETWORK_BACK_SPREAD_MS, OfficeRejoin } from "./officeRejoin";

/** One rejoin policy for the life of the app. The browser says when a waiting try is worth making at once. */
export function useOfficeRejoin(join: () => void): OfficeRejoin {
  const rejoinRef = useRef<OfficeRejoin | null>(null);
  const rejoin = rejoinRef.current ??= new OfficeRejoin(join);
  useEffect(() => {
    const networkBack = () => rejoin.trySoon(NETWORK_BACK_SPREAD_MS);
    const lookedAt = () => { if (document.visibilityState === "visible") rejoin.trySoon(); };
    window.addEventListener("online", networkBack);
    document.addEventListener("visibilitychange", lookedAt);
    return () => {
      window.removeEventListener("online", networkBack);
      document.removeEventListener("visibilitychange", lookedAt);
      rejoin.cancel();
    };
  }, [rejoin]);
  return rejoin;
}
