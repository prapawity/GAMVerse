import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import { createTestDatabase, SKIP_WITHOUT_DATABASE } from "../infra/testDatabase.js";

const skip = SKIP_WITHOUT_DATABASE;
const testDatabase = skip ? null : await createTestDatabase();
const { closeDatabase, database, initializeDatabase } = await import("../infra/db.js");
const { registerAccount, updateAccountNickname } = await import("../auth/service.js");
const { acceptOfficeInvite, createOffice, createOfficeInvite, removeOfficeMember } = await import("./repository.js");
const { OfficeShareLinks } = await import("./shareLinks.js");
const { deleteOffice } = await import("./deletedOffices.js");
const { DeadLinkError, readInvitation } = await import("./entryLinks.js");
const links = new OfficeShareLinks();
let office: { id: string };
before(async () => {
  if (skip) return;
  await initializeDatabase();
  for (const name of ["manee", "guest", "second", "third"]) await registerAccount(name, "correct-horse-1");
  office = await createOffice("manee", "Garden House");
});
after(async () => { await closeDatabase(); await testDatabase?.remove(); });

test("a visitor learns office and host from a working link, and one short answer from every other link", { skip }, async () => {
  const share = await links.create("manee", office.id), once = await createOfficeInvite("manee", false, office.id, undefined, "user");
  assert.deepEqual(await readInvitation({ kind: "share", token: share.token }), { valid: true, officeName: "Garden House", inviterName: null }, "a sign-in name is not given to strangers");
  await updateAccountNickname("manee", "มานี");
  for (const [kind, token] of [["share", share.token], ["join", once.token]] as const) assert.deepEqual(await readInvitation({ kind, token }), { valid: true, officeName: "Garden House", inviterName: "มานี" });
  const named = await createOfficeInvite("manee", false, office.id, "third", "user");
  await acceptOfficeInvite("guest", once.token);
  await links.revoke("manee", office.id, share.id);
  const ended = await links.create("manee", office.id);
  await database!.query("UPDATE app_office_share_links SET expires_at = now() - interval '1 minute' WHERE id = $1", [ended.id]);
  for (const [kind, token] of [["join", once.token], ["join", named.token], ["share", share.token], ["share", ended.token], ["join", "a".repeat(43)], ["share", "short"], ["share", undefined], ["other", share.token]] as const) {
    assert.deepEqual(await readInvitation({ kind, token }), { valid: false }, `${kind} ${token}`);
  }
});

test("a member who opens the old link again gets into the office; everybody else reads that it is dead", { skip }, async () => {
  const once = await createOfficeInvite("manee", false, office.id, undefined, "user"), share = await links.create("manee", office.id);
  assert.equal(await acceptOfficeInvite("second", once.token), office.id);
  assert.equal(await acceptOfficeInvite("second", once.token), office.id, "the answer to the first try may have been lost");
  await links.revoke("manee", office.id, share.id);
  assert.equal(await links.accept("second", { token: share.token }), office.id);
  assert.equal(await links.accept("manee", { token: share.token }), office.id);
  await assert.rejects(acceptOfficeInvite("third", once.token), DeadLinkError);
  await assert.rejects(links.accept("third", { token: share.token }), DeadLinkError);
  await assert.rejects(links.accept("third", { token: "short" }), DeadLinkError);
  await removeOfficeMember("manee", false, office.id, "second");
  await assert.rejects(acceptOfficeInvite("second", once.token), DeadLinkError, "a removed person does not come back with it");
  await deleteOffice("manee", false, office.id);
  assert.deepEqual(await readInvitation({ kind: "share", token: share.token }), { valid: false });
  await assert.rejects(links.accept("manee", { token: share.token }), DeadLinkError);
});
