import assert from "node:assert/strict";
import test, { after } from "node:test";
import { createTestDatabase, SKIP_WITHOUT_DATABASE } from "../infra/testDatabase.js";
import { parseLobbyPageOptions } from "../infra/lobbyPagination.js";

const testDatabase = SKIP_WITHOUT_DATABASE ? null : await createTestDatabase();
const { database, initializeDatabase, closeDatabase } = await import("../infra/db.js");
const { listLobbyPage } = await import("./lobbyRepository.js");
after(async () => {
  await closeDatabase();
  await testDatabase?.remove();
});

test(
  "an exact username precedes twelve substring username or email matches across paginated users",
  { skip: SKIP_WITHOUT_DATABASE },
  async () => {
    await initializeDatabase();
    const names = Array.from({ length: 14 }, (_, i) => (i < 7 ? `a${String(i).padStart(2, "0")}-target` : `a${String(i).padStart(2, "0")}`));
    await database!.query(
      "INSERT INTO app_users(username,password_salt,password_hash,email) SELECT username,'x','x',username || '-target@example.test' FROM unnest($1::text[]) username",
      [[...names, "target"]],
    );
    const session = { username: "root", role: "maintainer" };
    const first = await listLobbyPage("users", session, parseLobbyPageOptions({ search: "target", page: "1", pageSize: "12" }));
    const second = await listLobbyPage("users", session, parseLobbyPageOptions({ search: "target", page: "2", pageSize: "12" }));
    assert.equal(first.total, 15);
    assert.equal(second.total, 15);
    assert.equal(first.items[0]!.username, "target");
    assert.equal(first.items.length, 12);
    assert.deepEqual(
      [...first.items.slice(1), ...second.items].map((row) => row.username),
      names,
      "other users retain their alphabetical ordering across pages",
    );
    const noSearch = await listLobbyPage("users", session, parseLobbyPageOptions({ page: "1", pageSize: "100" }));
    assert.deepEqual(
      noSearch.items.map((row) => row.username),
      [...names, "target"],
      "unfiltered results retain alphabetical ordering",
    );
  },
);
