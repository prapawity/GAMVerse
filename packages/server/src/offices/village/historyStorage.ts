import type { VillageAction, VillageHistoryEntry } from "@gammyverse/shared";
import type { PoolClient } from "pg";

/** Permanent transfer copies keep their original order even after one of them is restored. */
export async function readVillageHistory(client: PoolClient, officeId: string) {
  const rows = (
    await client.query<{
      id: string;
      kind: "original" | "village";
      ten_teams: boolean;
      created_at: Date;
      transfer_version: number;
      transfer_action: VillageAction | null;
      display_kind: string | null;
    }>(
      "SELECT id::text,kind,ten_teams,created_at,transfer_version,source_metadata->>'transferAction' AS transfer_action,source_metadata->>'displayKind' AS display_kind FROM app_office_village_archives WHERE office_id=$1 ORDER BY transfer_version DESC",
      [officeId],
    )
  ).rows;
  const history: VillageHistoryEntry[] = rows.map((row) => ({
    id: row.id,
    kind:
      row.display_kind === "original" || row.display_kind === "village" || row.display_kind === "ten-teams"
        ? row.display_kind
        : row.ten_teams
          ? "ten-teams"
          : row.kind,
    createdAt: row.created_at.toISOString(),
    transferVersion: row.transfer_version,
  }));
  return { history, lastTransferAction: rows[0]?.transfer_action ?? undefined };
}
