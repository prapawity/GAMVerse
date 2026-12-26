import assert from "node:assert/strict";
import test from "node:test";
import type { DiagnosticItem } from "@gammyverse/shared";
import { EMPTY_HISTORY, loadEvents, NEWEST_EVENTS, olderEvents } from "./diagnosticHistory";

const items = Array.from({ length: 24 }, (_, i): DiagnosticItem => ({
  id: String(i), occurredAt: "2026-01-01T11:20:00Z", source: "realtime", code: "event_loop_stall", metrics: { durationMs: 350 }, officeId: null,
}));
const known = { batch: { items, nextCursor: "older 9", location: NEWEST_EVENTS, updatedAt: 123 }, index: 2, error: null };
const signal = () => new AbortController().signal;

test("an older batch uses actual page counts and keeps a way back even if the remaining events expired", async () => {
  const location = olderEvents(known.batch);
  assert.deepEqual(location, { before: "older 9", firstPage: 4, previous: NEWEST_EVENTS });
  const empty = await loadEvents("", location, known, signal(), false, async (url, options) => {
    assert.equal(url, "/api/maintainer/diagnostics?before=older%209");
    assert.equal(options?.credentials, "include");
    return Response.json({ items: [], nextCursor: null });
  });
  assert.ok(empty?.batch?.location.previous);
  assert.equal(olderEvents(empty.batch), null);
  const back = await loadEvents("", empty.batch.location.previous, empty, signal(), true, async () => Response.json({ items, nextCursor: "older 9" }));
  assert.equal(back?.index, 2);
  assert.equal(back?.batch?.location.firstPage, 1);
});

test("temporary failures keep the last dated page, while a lost session or role clears it", async () => {
  for (const [status, error] of [[401, "plain.signedOut"], [403, "diag.denied"], [503, "plain.away"], [400, "diag.failed"]] as const) {
    const result = await loadEvents("", NEWEST_EVENTS, known, signal(), false, async () => Response.json({}, { status }));
    assert.deepEqual(result, { ...(status === 401 || status === 403 ? EMPTY_HISTORY : known), error });
  }
  const absent = await loadEvents("", NEWEST_EVENTS, known, signal(), false, async () => Response.json({}));
  assert.deepEqual(absent, { ...known, error: "diag.failed" });
});

test("a superseded result or failure cannot update the new view, even if its fetch ignores cancellation", async () => {
  for (const status of [200, 403]) {
    const request = new AbortController();
    const result = await loadEvents("", NEWEST_EVENTS, known, request.signal, false, async () => {
      request.abort();
      return Response.json({ items: [], nextCursor: null }, { status });
    });
    assert.equal(result, null);
  }
});
