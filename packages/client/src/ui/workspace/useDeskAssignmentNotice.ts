import { useEffect, useMemo, useState } from "react";
import type { OfficeConnection } from "../../connection/officeConnection";
import type { OfficeDesk } from "@gammyverse/shared";
import { acceptNotice, currentNotice, DeskAssignmentNoticeState, observeDeskAssignmentChanges, type AcceptedNotice } from "./deskAssignmentNotice";

export interface DeskAssignmentNoticeProps {
  room: OfficeConnection | null;
  officeId: string | null;
  sessionKey: string | null;
  username: string | null;
  desks: readonly OfficeDesk[];
  configVersion: number;
  onRefresh(): void;
}
export function useDeskAssignmentNotice({ room, officeId, sessionKey, username, desks, configVersion, onRefresh }: DeskAssignmentNoticeProps) {
  const owner = useMemo(() => room && officeId && sessionKey && username ? new DeskAssignmentNoticeState({ officeId, sessionKey, username }) : null, [room, officeId, sessionKey, username]);
  const [accepted, setAccepted] = useState<AcceptedNotice | null>(null);
  useEffect(() => {
    if (!owner) return;
    owner.observe(desks, configVersion);
    setAccepted((now) => acceptNotice(now, owner));
  }, [owner, desks, configVersion]);
  useEffect(() => {
    if (!owner || !room) return;
    return observeDeskAssignmentChanges(owner, room, { changed: () => setAccepted((now) => acceptNotice(now, owner)), refresh: onRefresh });
  }, [owner, room, onRefresh]);
  const shown = currentNotice(accepted, owner, desks);
  const dismiss = () => {
    if (!shown) return;
    shown.owner.dismiss(shown);
    setAccepted(now => now === shown ? acceptNotice(now, shown.owner) : now);
  };
  return { notice: shown?.notice ?? null, dismiss };
}
