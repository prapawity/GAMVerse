import { useCallback, useEffect, useRef } from "react";
import { readOfficeLayoutKind, readRoomLayout, type OfficeLayoutKind, type RoomLayout } from "@gammyverse/shared";
import { OfficeMapRead } from "./officeMapRead";

export function useOfficeMapRead({
  endpoint,
  username,
  officeId,
  knownDeskVersion,
  knownState,
  recordVersion,
  show,
  receiveLayoutKind,
}: {
  endpoint: string;
  username: string | null;
  officeId: string | null;
  knownDeskVersion(): number;
  knownState(): unknown;
  recordVersion(version: number): void;
  show(layout: RoomLayout | null): void;
  receiveLayoutKind(kind: OfficeLayoutKind, officeId: string, fromHttp: boolean): void;
}) {
  const reader = useRef<OfficeMapRead | null>(null),
    latest = useRef({ knownDeskVersion, knownState, recordVersion, show, receiveLayoutKind });
  latest.current = { knownDeskVersion, knownState, recordVersion, show, receiveLayoutKind };
  useEffect(() => {
    if (!username || !officeId) {
      latest.current.show(null);
      return;
    }
    latest.current.show(null);
    latest.current.recordVersion(1);
    const next = new OfficeMapRead(
      async (signal) => {
        const response = await fetch(`${endpoint}/offices/${officeId}/map`, {
          credentials: "include",
          signal,
        });
        if (!response.ok) throw new Error("Map unavailable");
        return response.json();
      },
      () => latest.current.knownDeskVersion(),
      (map) => {
        const kind = readOfficeLayoutKind(map.config);
        if (!kind) return;
        latest.current.receiveLayoutKind(kind, officeId, true);
        latest.current.recordVersion(map.desksVersion);
        latest.current.show(readRoomLayout(map.config));
      },
      () => latest.current.knownState(),
    );
    reader.current = next;
    void next.refresh();
    return () => {
      next.stop();
      if (reader.current === next) reader.current = null;
    };
  }, [endpoint, username, officeId]);
  return useCallback(() => {
    void reader.current?.refresh();
  }, []);
}
