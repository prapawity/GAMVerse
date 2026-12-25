import type { VoiceProblemCounts, VoiceProblemReport } from "@gammyverse/shared";
import { database } from "./db.js";

export const VOICE_PROBLEM_WINDOW_MS = 24 * 60 * 60 * 1_000;
type Queryable = Pick<NonNullable<typeof database>, "query">;

/**
 * Remembers in this process alone whose report was counted, so that the stored reports need no name and still count people.
 * After a restart somebody can be counted twice.
 */
export class CountedPeople {
  private readonly people = new Map<string, { firstMs: number; reasons: Set<string>; counted: boolean }>();
  /** null: this person has reported the same reason already. */
  add(person: string, reason: string, nowMs: number): { first: boolean } | null {
    for (const [name, { firstMs }] of this.people) { if (nowMs - firstMs < VOICE_PROBLEM_WINDOW_MS) break; this.people.delete(name); }
    const known = this.people.get(person);
    if (known?.reasons.has(reason)) return null;
    const first = !known?.counted;
    if (known) { known.reasons.add(reason); known.counted = true; }
    else this.people.set(person, { firstMs: nowMs, reasons: new Set([reason]), counted: true });
    return { first };
  }
  /** The report was not stored, so the next one counts in its place. */
  takeBack(person: string, reason: string, { first }: { first: boolean }): void {
    const known = this.people.get(person);
    known?.reasons.delete(reason);
    if (known && first) known.counted = false;
  }
}

/** Kept among the technical reports, which are deleted after DIAGNOSTIC_RETENTION_DAYS. */
export async function storeVoiceProblem({ reason, way, browser }: VoiceProblemReport, first: boolean, queryable: Queryable | null = database): Promise<void> {
  if (!queryable) throw new Error("Voice reports require PostgreSQL.");
  await queryable.query("INSERT INTO app_runtime_diagnostics(source, code, metrics) VALUES ('browser', 'media_error', $1::jsonb)", [JSON.stringify({ reason, way, browser, first })]);
}

export async function countVoiceProblems(queryable: Queryable | null = database): Promise<VoiceProblemCounts> {
  if (!queryable) throw new Error("Voice reports require PostgreSQL.");
  const { rows } = await queryable.query<{ people: number; blocked: number }>(
    `SELECT count(*) FILTER (WHERE metrics->>'first' = 'true')::int AS people, count(*) FILTER (WHERE metrics->>'reason' = 'blocked')::int AS blocked
     FROM app_runtime_diagnostics
     WHERE source = 'browser' AND code = 'media_error' AND metrics ? 'reason' AND occurred_at >= now() - $1::integer * interval '1 millisecond'`, [VOICE_PROBLEM_WINDOW_MS]);
  const { people, blocked } = rows[0]!;
  return { people: Math.max(people, blocked), blocked };
}
