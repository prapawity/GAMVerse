import assert from "node:assert/strict";
import test from "node:test";
import type { Pool } from "pg";
import { CHAT_ACTIVITY_MAX_ITEMS, listChatActivity } from "./chatActivity.js";
import { ChatHistoryAuthorizationError } from "./chatRepository.js";

const NOW_MS = Date.parse("2026-12-27T12:00:00Z"), OFFICE = "office-a";
const row = (id: string, scope = "dm", sender = "alice", recipient: string | null = "bob", office = OFFICE, at = NOW_MS - 1000) => ({ id, office_id: office, scope, sender_username: sender, recipient_username: recipient, created_at: new Date(at), body: "private message content" });
function fixture(rows: unknown[] = []) {
  const calls: { sql: string; values: unknown[] }[] = [];
  const store = { query: async (sql: string, values: unknown[]) => { calls.push({ sql, values }); return { rows }; } } as unknown as Pick<Pool, "query">;
  return { store, calls };
}

test("chat activity checks actual office membership before querying metadata", async () => {
  const f = fixture();
  await assert.rejects(listChatActivity("outsider", OFFICE, f.store, async () => null, NOW_MS), ChatHistoryAuthorizationError);
  assert.equal(f.calls.length, 0);
});

test("activity metadata cannot reveal another office or another pair's direct messages", async () => {
  const f = fixture([row("1"), row("2", "dm", "bob", "alice"), row("3", "office", "carol", null), row("4", "dm", "bob", "carol"), row("5", "dm", "alice", "bob", "office-b"), row("6", "dm", "alice", "bob", OFFICE, NOW_MS - 24 * 60 * 60 * 1000 - 1), row("7", "dm", "alice", "bob", OFFICE, NOW_MS + 1)]);
  const messages = await listChatActivity("alice", OFFICE, f.store, async () => "user", NOW_MS);
  assert.deepEqual(messages.map(message => message.id), ["3", "2", "1"]);
  assert.ok(messages.every(message => !("body" in message) && !("text" in message)));
  assert.deepEqual(Object.keys(messages.find(message => message.scope === "office")!).sort(), ["createdAt", "id", "officeId", "scope", "senderUsername"].sort());
  assert.equal(f.calls.length, 1);
  assert.doesNotMatch(f.calls[0]!.sql, /SELECT\s+\*|\bbody\b/);
  assert.match(f.calls[0]!.sql, /office_id\s*=\s*\$1/);
  assert.match(f.calls[0]!.sql, /sender_username\s*=\s*\$2\s+OR\s+recipient_username\s*=\s*\$2/);
  assert.match(f.calls[0]!.sql, /ORDER BY created_at DESC, app_office_chat_messages\.id DESC/);
  assert.deepEqual(f.calls[0]!.values.slice(0, 2), [OFFICE, "alice"]);
  assert.equal(f.calls[0]!.values.at(-1), CHAT_ACTIVITY_MAX_ITEMS);
});

test("metadata responses remain bounded and include the exact 24-hour boundary", async () => {
  const f = fixture(Array.from({ length: CHAT_ACTIVITY_MAX_ITEMS + 5 }, (_, index) => row(String(index + 1), "dm", "alice", "bob", OFFICE, NOW_MS - 24 * 60 * 60 * 1000)));
  const messages = await listChatActivity("alice", OFFICE, f.store, async () => "user", NOW_MS);
  assert.equal(messages.length, CHAT_ACTIVITY_MAX_ITEMS);
  assert.equal(messages[0]!.id, String(CHAT_ACTIVITY_MAX_ITEMS + 5));
});
