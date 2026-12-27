import type { OfficeDeskChangeResult } from "@gammyverse/shared";
import { useLayoutEffect, useState, useSyncExternalStore } from "react";
import { desksForMap, OfficeDesksController, type OfficeDesksContext, type OfficeDesksState } from "./officeDesks";

const EMPTY_DESKS_STATE: OfficeDesksState = { desks: [], configVersion: 0, pendingDeskId: null, loading: false, error: null };

export function useOfficeDesks(context: OfficeDesksContext, apply: (result: OfficeDeskChangeResult) => boolean, select: (zoneId: string | null) => void) {
  const [controller] = useState(() => new OfficeDesksController());
  const snapshot = useSyncExternalStore(controller.subscribe, () => controller.snapshot);
  const { endpoint, officeId, username, sessionKey, configVersion } = context;
  useLayoutEffect(() => {
    controller.configure({ endpoint, officeId, username, sessionKey, configVersion });
    void controller.refreshQuietly();
  }, [controller, endpoint, officeId, username, sessionKey, configVersion]);
  useLayoutEffect(() => () => controller.configure({ endpoint: "", officeId: null, username: null, sessionKey: null, configVersion: 0 }), [controller]);
  const identitySnapshot = controller.matchesContext(context) ? snapshot : EMPTY_DESKS_STATE;
  const currentSnapshot = desksForMap(identitySnapshot, configVersion);
  const changeDeskOwnership = async (zoneId: string, action: "claim" | "unclaim") => {
    const desk = currentSnapshot.desks.find(desk => desk.zoneId === zoneId);
    if (!desk || currentSnapshot.loading || currentSnapshot.pendingDeskId !== null) {
      void controller.refresh();
      return false;
    }
    const result = await controller[action](desk.id);
    if (result && apply(result)) select(action === "claim" ? zoneId : null);
    return Boolean(result);
  };
  return {
    ...currentSnapshot,
    ownDesk: currentSnapshot.desks.find(desk => desk.ownerUsername === username) ?? null,
    /** By itself: no sentence when it fails, it tries again. */
    refresh: controller.refreshQuietly,
    /** The person asked. */
    retry: controller.refresh,
    choose: (id: string) => controller.choose(id, apply),
    claimDeskZone: (zoneId: string) => changeDeskOwnership(zoneId, "claim"),
    unclaimDeskZone: (zoneId: string) => changeDeskOwnership(zoneId, "unclaim"),
  };
}
