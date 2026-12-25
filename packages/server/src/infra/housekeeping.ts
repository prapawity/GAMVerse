import type { Pool } from "pg";
import { database } from "./db.js";
import { logServerError, logServerEvent } from "./logger.js";
import { pruneAuditEvents } from "./audit.js";

export const HOUSEKEEPING_INTERVAL_MS = 60 * 60 * 1000;
export const FIRST_RUN_DELAY_MS = 60 * 1000;

type Store = Pick<Pool, "query">;
type Job = { name: string; run(store: Store): Promise<number> };
const deleteRows = (sql: string) => async (store: Store) => (await store.query(sql)).rowCount ?? 0;

/**
 * The only automatic clean-up. It removes what has ended by itself or was deleted by a person: sessions, invites, old
 * audit rows, and offices whose owner deleted them 30 days ago. It must never delete accounts or offices because nobody
 * used them: people come back from long leave, and a restored backup is always "unused for a long time".
 */
export const HOUSEKEEPING_JOBS: readonly Job[] = [
  { name: "sessions", run: deleteRows("DELETE FROM app_sessions WHERE expires_at < now() OR revoked_at < now() - interval '30 days'") },
  { name: "invites", run: deleteRows("DELETE FROM app_office_invites WHERE expires_at < now() OR accepted_at < now() - interval '30 days' OR revoked_at < now() - interval '30 days'") },
  { name: "audit", run: pruneAuditEvents },
  { name: "deleted-offices", run: deleteRows("DELETE FROM app_offices WHERE archived_at IS NOT NULL AND purge_after < now()") },
];

/** One failing job neither stops the others nor the server. */
export async function runHousekeeping(store: Store | null = database, jobs: readonly Job[] = HOUSEKEEPING_JOBS) {
  if (!store) return;
  for (const job of jobs) {
    try {
      const removed = await job.run(store);
      if (removed > 0) logServerEvent("api", "housekeeping.removed", { job: job.name, removed });
    } catch (error) { logServerError("api", "housekeeping.failed", error, { job: job.name }); }
  }
}

/** Call this after the server listens, so that clean-up can never keep the site from starting. */
export function startHousekeeping(run: () => Promise<void> = runHousekeeping) {
  setTimeout(() => void run(), FIRST_RUN_DELAY_MS).unref();
  setInterval(() => void run(), HOUSEKEEPING_INTERVAL_MS).unref();
  logServerEvent("api", "housekeeping.scheduled", { firstRunInMs: FIRST_RUN_DELAY_MS, intervalMs: HOUSEKEEPING_INTERVAL_MS });
}
