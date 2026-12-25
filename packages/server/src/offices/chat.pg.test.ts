import assert from "node:assert/strict";
import test, { after } from "node:test";
import { CHAT_PAGE_SIZE, CHAT_UNREAD_CAP, type ChatMessage } from "@gammyverse/shared";
import { createTestDatabase, SKIP_WITHOUT_DATABASE } from "../infra/testDatabase.js";

const skip = SKIP_WITHOUT_DATABASE;
const testDatabase = skip ? null : await createTestDatabase();
const { closeDatabase, database, initializeDatabase } = await import("../infra/db.js");
const { chatHistory, persistChatMessage } = await import("./chatRepository.js");
const { listChatThreads, markChatRead } = await import("./chatReads.js");
after(async () => { await closeDatabase(); await testDatabase?.remove(); });

let office = "";
const say = (senderUsername: string, text: string, recipientUsername?: string) => persistChatMessage({ id: "", officeId: office, scope: recipientUsername ? "dm" : "office", senderUsername, recipientUsername, text, createdAt: "" } as ChatMessage);
const unread = async (username: string) => Object.fromEntries((await listChatThreads(username, office)).map((entry) => [entry.thread, entry.unread]));

test("setup", { skip }, async () => {
  await initializeDatabase();
  await database!.query("INSERT INTO app_users(username, password_salt, password_hash, nickname) VALUES ('owner', 'x', 'x', NULL), ('alice', 'x', 'x', 'Alice A.'), ('bob', 'x', 'x', NULL), ('carol', 'x', 'x', NULL), ('late', 'x', 'x', NULL), ('eve', 'x', 'x', NULL)");
  office = (await database!.query<{ id: string }>("INSERT INTO app_offices(name, owner_username) VALUES ('Chat', 'owner') RETURNING id")).rows[0]!.id;
  await database!.query("INSERT INTO app_office_memberships(office_id, username) SELECT $1, unnest(ARRAY['alice', 'bob', 'carol'])", [office]);
});

test("a direct message to somebody who is away is waiting as unread, and stays read after a reload", { skip }, async () => {
  const sent = await say("alice", "see you at nine", "bob");
  const [officeThread, direct] = await listChatThreads("bob", office);
  assert.deepEqual(officeThread, { thread: "office", unread: 0 });
  assert.deepEqual(direct, { thread: "dm:alice", username: "alice", displayName: "Alice A.", unread: 1, lastMessage: { id: sent.id, senderUsername: "alice", text: "see you at nine", createdAt: sent.createdAt } });
  assert.deepEqual(await unread("alice"), { office: 0, "dm:bob": 0 }, "own messages are never unread");
  assert.deepEqual(await unread("carol"), { office: 0 }, "nobody else learns about the conversation");
  await markChatRead("bob", office, { thread: "dm:alice", lastReadId: sent.id });
  assert.deepEqual(await unread("bob"), { office: 0, "dm:alice": 0 });
  await say("alice", "and one more", "bob");
  await markChatRead("bob", office, { thread: "dm:alice", lastReadId: "1" });
  assert.equal((await unread("bob"))["dm:alice"], 1, "an older mark does not move the reading back");
  await markChatRead("bob", office, { thread: "dm:alice", lastReadId: "9223372036854775807" });
  await say("alice", "later", "bob");
  assert.equal((await unread("bob"))["dm:alice"], 1, "a mark cannot reach into the future");
});

test("office messages count from the moment a person joined, and the count has an end", { skip }, async () => {
  await say("alice", "before");
  await database!.query("INSERT INTO app_office_memberships(office_id, username, joined_at) VALUES ($1, 'late', now())", [office]);
  assert.equal((await unread("late")).office, 0);
  assert.equal((await unread("bob")).office, 1);
  await say("alice", "after");
  assert.equal((await unread("late")).office, 1);
  for (let i = 0; i < CHAT_UNREAD_CAP + 20; i++) await say("alice", `message ${i}`);
  assert.equal((await unread("late")).office, CHAT_UNREAD_CAP);
});

test("strangers and former members get nothing, and nothing is stored for them", { skip }, async () => {
  await assert.rejects(listChatThreads("eve", office), /access denied/);
  await assert.rejects(markChatRead("eve", office, { thread: "office", lastReadId: "1" }), /access denied/);
  await assert.rejects(markChatRead("bob", office, { thread: "dm:eve", lastReadId: "1" }), /not an office member/);
  await assert.rejects(markChatRead("bob", office, { thread: "nearby", lastReadId: "1" }), /Invalid/);
  assert.equal((await database!.query("SELECT 1 FROM app_office_chat_reads WHERE username = 'eve' OR thread = 'dm:eve'")).rowCount, 0);
});

test("a busy office deletes nobody's messages, and a page of a long history reads only that page", { skip }, async () => {
  const first = await say("bob", "the agreement", "carol");
  await database!.query("INSERT INTO app_office_chat_messages(office_id, scope, sender_username, body) SELECT $1, 'office', 'alice', 'noise ' || i FROM generate_series(1, 60000) i", [office]);
  await database!.query("INSERT INTO app_office_chat_messages(office_id, scope, sender_username, recipient_username, body) SELECT $1, 'dm', CASE WHEN i % 2 = 0 THEN 'alice' ELSE 'owner' END, CASE WHEN i % 2 = 0 THEN 'owner' ELSE 'alice' END, 'direct ' || i FROM generate_series(1, 60000) i", [office]);
  await database!.query("ANALYZE app_office_chat_messages");
  await say("alice", "one more");
  assert.deepEqual((await chatHistory("carol", office, "dm", "bob", undefined)).map((message) => message.id), [first.id]);

  type Plan = { "Node Type": string; "Actual Rows": number; Plans?: Plan[] };
  const flat = (plan: Plan): Plan[] => [plan, ...(plan.Plans ?? []).flatMap(flat)];
  const explained = async (scope: string, target: string | undefined, before: string | undefined) => {
    const plans: Plan[] = [];
    await chatHistory("alice", office, scope, target, before, { query: async (sql: string, values: unknown[]) => {
      if (/ORDER BY id DESC/.test(sql)) plans.push((await database!.query<{ "QUERY PLAN": { Plan: Plan }[] }>(`EXPLAIN (ANALYZE, FORMAT JSON) ${sql}`, values)).rows[0]!["QUERY PLAN"][0]!.Plan);
      return database!.query(sql, values);
    } } as never);
    return flat(plans[0]!);
  };
  const middle = async (scope: string) => (await database!.query<{ id: string }>("SELECT id::text FROM app_office_chat_messages WHERE office_id = $1 AND scope = $2 ORDER BY id OFFSET 30000 LIMIT 1", [office, scope])).rows[0]!.id;
  for (const [scope, target] of [["office", undefined], ["dm", "owner"]] as const) for (const before of [undefined, await middle(scope)]) {
    const nodes = await explained(scope, target, before);
    assert.equal(nodes.some((node) => node["Node Type"] === "Seq Scan"), false, scope);
    assert.ok(Math.max(...nodes.map((node) => node["Actual Rows"])) <= 2 * CHAT_PAGE_SIZE, `${scope} read ${Math.max(...nodes.map((node) => node["Actual Rows"]))} rows for one page`);
    const page = await chatHistory("alice", office, scope, target, before);
    assert.equal(page.length, CHAT_PAGE_SIZE);
    if (scope === "dm") assert.deepEqual([...new Set(page.map((message) => message.senderUsername))].sort(), ["alice", "owner"], "both directions are in the page");
  }
});

test("messages from before the reading marks existed are not shown as new, later ones are", { skip }, async () => {
  // The database as it was before migration 044, with the long history of the tests above.
  await database!.query("DROP TABLE app_office_chat_reads");
  await database!.query("DELETE FROM app_schema_migrations WHERE version = 44");
  await database!.query("INSERT INTO app_office_chat_messages(office_id, scope, sender_username, recipient_username, body) VALUES ($1, 'dm', 'alice', 'no-account', 'to somebody without an account')", [office]);
  await initializeDatabase();
  for (const person of ["owner", "alice", "bob", "carol", "late"]) {
    const counts = await unread(person);
    assert.deepEqual([...new Set(Object.values(counts))], [0], `${person}: ${JSON.stringify(counts)}`);
  }
  assert.deepEqual(Object.keys(await unread("owner")), ["office", "dm:alice"]);
  await say("alice", "new for everybody");
  await say("alice", "new for the owner", "owner");
  assert.deepEqual(await unread("owner"), { office: 1, "dm:alice": 1 });
  assert.deepEqual(await unread("bob"), { office: 1, "dm:alice": 0, "dm:carol": 0 });
});
