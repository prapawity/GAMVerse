import { useEffect, useRef } from "react";
import { readOfficeLayoutKind, readRoomLayout, type OfficeLayoutKind, type RoomLayoutProp } from "@gammyverse/shared";
import { alignGeneratedAircraft, mayAlignGeneratedAircraft } from "./alignGeneratedAircraft";
import { plainText } from "../entry/plainRequest";

/** Apply the old-to-new generated stand change once, using ordinary conflict-checked prop edits. */
export function useAlignGeneratedAircraft(officeId: string | undefined, canEdit: boolean, endpoint: string, onError: (message: string) => void, layoutKind: OfficeLayoutKind = "original") {
  const attempted = useRef(new Set<string>());
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  useEffect(() => {
    if (!mayAlignGeneratedAircraft(layoutKind) || !officeId || !canEdit || attempted.current.has(officeId)) return;
    const marker = `gammyverse.airfield-aligned.v1.${officeId}`;
    if (localStorage.getItem(marker)) return;
    attempted.current.add(officeId);
    const controller = new AbortController();
    const init = { credentials: "include" as const, signal: controller.signal };
    void (async () => {
      const [mapResponse, propsResponse] = await Promise.all([
        fetch(`${endpoint}/offices/${officeId}/map`, init),
        fetch(`${endpoint}/offices/${officeId}/props`, init),
      ]);
      if (!mapResponse.ok || !propsResponse.ok) throw new Error("Could not load the aircraft positions.");
      const map = await mapResponse.json() as { config?: unknown };
      const data = await propsResponse.json() as { props?: RoomLayoutProp[] };
      if (!map.config || !Array.isArray(data.props)) throw new Error("Could not load the aircraft positions.");
      const readKind = readOfficeLayoutKind(map.config);
      if (!readKind || readKind !== readOfficeLayoutKind(data)) throw new Error("The office layout changed. Try again.");
      if (!mayAlignGeneratedAircraft(readKind)) return;
      const moves = alignGeneratedAircraft(readRoomLayout(map.config), data.props);
      const ops = moves.map(({ base, prop }) => ({ op: "upsert", base, prop }));
      if (ops.length) {
        const response = await fetch(`${endpoint}/offices/${officeId}/props/ops`, {
          ...init, method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ops, layoutKind: readKind }),
        });
        const result = await response.json() as { error?: string; conflicts?: unknown[] };
        if (!response.ok || result.conflicts?.length) throw new Error(result.error ?? "Some aircraft could not be moved because the map changed.");
      }
      if (!controller.signal.aborted) localStorage.setItem(marker, "1");
    })().catch((error: unknown) => {
      if (controller.signal.aborted) return;
      onErrorRef.current(plainText(error, "Could not move the aircraft."));
    });
    return () => { controller.abort(); attempted.current.delete(officeId); };
  }, [officeId, canEdit, endpoint, layoutKind]);
}
