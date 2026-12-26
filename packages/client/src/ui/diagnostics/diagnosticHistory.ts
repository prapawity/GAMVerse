import type { DiagnosticPage } from "@gammyverse/shared";
import { PlainError, requestJson } from "../entry/plainRequest";
import { sayNow } from "../words/sayNow";
import { EVENTS_PER_PAGE } from "./diagnosticView";

/** Back links store only cursors and offsets, never old records. The API chooses the batch size. */
export interface EventLocation { firstPage: number; before?: string; previous?: EventLocation }
export const NEWEST_EVENTS: EventLocation = { firstPage: 1 };
interface EventBatch extends DiagnosticPage { location: EventLocation; updatedAt: number }
type EventError = "diag.denied" | "diag.failed" | "plain.offline" | "plain.signedOut" | "plain.away";
export interface EventHistory {
  batch: EventBatch | null;
  index: number;
  error: EventError | null;
}
export const EMPTY_HISTORY: EventHistory = { batch: null, index: 0, error: null };

export function olderEvents({ items, location, nextCursor }: EventBatch): EventLocation | null {
  if (!nextCursor) return null;
  return { before: nextCursor, firstPage: location.firstPage + Math.ceil(items.length / EVENTS_PER_PAGE), previous: location };
}

function failure(cause: unknown): EventError {
  if (!(cause instanceof PlainError)) return "diag.failed";
  const { kind, status } = cause.failure;
  if (kind === "signedOut") return "plain.signedOut";
  if (status === 403) return "diag.denied";
  if (kind === "offline") return "plain.offline";
  return kind === "away" ? "plain.away" : "diag.failed";
}

/** A late response cannot replace a newer page. Transient errors preserve the last dated result, lost access clears it. */
export async function loadEvents(endpoint: string, location: EventLocation, current: EventHistory, signal: AbortSignal, lastPage: boolean, fetcher?: typeof fetch): Promise<EventHistory | null> {
  const query = location.before ? "?before=" + encodeURIComponent(location.before) : "";
  try {
    const result = await requestJson<DiagnosticPage>(endpoint + "/api/maintainer/diagnostics" + query, {
      signal, failure: sayNow("diag.failed"), fetcher,
    });
    if (signal.aborted) return null;
    if (!Array.isArray(result.items)) return { ...current, error: "diag.failed" };
    const index = lastPage ? Math.max(0, Math.ceil(result.items.length / EVENTS_PER_PAGE) - 1) : 0;
    return { batch: { ...result, location, updatedAt: Date.now() }, index, error: null };
  } catch (cause) {
    if (signal.aborted) return null;
    const error = failure(cause);
    return { ...(error === "diag.denied" || error === "plain.signedOut" ? EMPTY_HISTORY : current), error };
  }
}
