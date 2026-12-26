import { readOfficeLayoutKind, type OfficeLayoutKind } from "@gammyverse/shared";
import type { PoolClient } from "pg";

export class OfficeLayoutChanged extends Error {
  readonly code = "layout-changed";
  constructor() {
    super("This work belongs to the other office layout.");
  }
}

export function draftLayoutKind(input: unknown): OfficeLayoutKind {
  const source = readOfficeLayoutKind(input);
  if (!source) throw new Error("Office layout type is invalid.");
  return source;
}

/** Missing markers identify work from before a village was created. They never mean the current map. */
export function layoutMarker(kind: OfficeLayoutKind | undefined) {
  return kind === "village" || kind === "ten-teams" ? { layoutKind: kind } : {};
}

/** Read on the same connection in a new statement AFTER the lock. A switch may have committed during the wait. */
export async function checkDraftLayout(client: Pick<PoolClient, "query">, officeId: string, drafts: readonly OfficeLayoutKind[]) {
  const result = await client.query<{ state: string; ten_teams: boolean }>("SELECT state, ten_teams FROM app_office_village_states WHERE office_id = $1", [officeId]);
  const active = result.rows[0]?.ten_teams ? "ten-teams" : result.rows[0]?.state === "village" ? "village" : "original";
  if (drafts.some((kind) => kind !== active)) throw new OfficeLayoutChanged();
}
