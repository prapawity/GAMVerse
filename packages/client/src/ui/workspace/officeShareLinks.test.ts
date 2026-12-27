import assert from "node:assert/strict";
import test from "node:test";
import { OfficeShareLinks, canManageOfficeShareLinks } from "./officeShareLinks";

const OFFICE = { id: "office-a", name: "Team office", role: "admin" };
const LINK = { kind: "many", id: "link-a", createdAt: "2026-10-19T00:00:00Z", expiresAt: "2099-10-26T00:00:00Z" };
const ONCE = { ...LINK, kind: "once", id: "1" };
const TOKEN = "a".repeat(43);
const ORIGIN = "https://office.example", API = "https://api.example";
const response = (value: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(value), { status }));
const invite = { id: ONCE.id, token: TOKEN, role: "user", expiresAt: ONCE.expiresAt };
const denied = async () => { throw new Error("Clipboard blocked"); };

test("office sharing exposes management only to privileged roles", () => {
  for (const role of ["owner", "admin", "maintainer"]) assert.equal(canManageOfficeShareLinks(role), true);
  for (const role of ["user", "", "OWNER"]) assert.equal(canManageOfficeShareLinks(role), false);
});
test("opening lists both kinds without reconstructing URLs, then one press makes and copies the selected kind", async () => {
  const calls: { url: string; init: RequestInit }[] = [], copied: string[] = [];
  const shares = new OfficeShareLinks(API, ORIGIN, async (url, init) => {
    calls.push({ url, init });
    if (url.endsWith("/invites")) return response({ invite }, 201);
    return init.method === "POST" ? response({ link: { ...LINK, token: TOKEN } }, 201) : response({ links: [{ ...LINK, token: TOKEN }, ONCE] });
  }, async value => { copied.push(value); });
  await shares.open(OFFICE);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].init.method, "GET");
  assert.deepEqual(shares.snapshot.links, [LINK, ONCE]);
  assert.equal(shares.snapshot.manual, null);
  await shares.makeLink();
  assert.equal(calls[1].url, API + "/offices/office-a/invites");
  assert.equal(calls[1].init.credentials, "include");
  assert.deepEqual(JSON.parse(String(calls[1].init.body)), { role: "user" });
  assert.equal(shares.snapshot.copiedId, ONCE.id);
  shares.chooseLink("many");
  assert.equal(shares.snapshot.copiedId, null);
  await shares.makeLink(); await shares.makeLink();
  assert.equal(calls[2].init.credentials, "include");
  assert.equal(calls[2].init.body, undefined, "share links never accept a client-selected admin role");
  assert.equal(shares.snapshot.kind, "many");
  assert.equal(shares.snapshot.copiedId, LINK.id);
  assert.deepEqual(copied, [ORIGIN + "/join/" + TOKEN, ORIGIN + "/share/" + TOKEN, ORIGIN + "/share/" + TOKEN]);
  assert.ok(!JSON.stringify(shares.snapshot).includes(TOKEN), "successful copy leaves no raw address");
});
for (const kind of ["once", "many"] as const) {
  test(kind + " clipboard refusal retains only this address until a successful retry", async () => {
    const writes: string[] = [];
    const shares = new OfficeShareLinks(API, ORIGIN, async (_, init) => init.method === "POST"
      ? response({ invite, link: { ...LINK, token: TOKEN } }, 201) : response({ links: [LINK, ONCE] }),
      async value => { writes.push(value); if (writes.length === 1) await denied(); });
    await shares.open(OFFICE, kind);
    await shares.makeLink();
    const url = ORIGIN + (kind === "once" ? "/join/" : "/share/") + TOKEN;
    assert.equal(shares.snapshot.manual?.url, url);
    assert.equal(shares.snapshot.copiedId, null);
    await shares.copyLink();
    assert.deepEqual(writes, [url, url]);
    assert.equal(shares.snapshot.manual, null);
    assert.ok(shares.snapshot.copiedId);
  });
  test(kind + " a consumed or revoked link disappears before retry and is never offered on reopen", async () => {
    let writes = 0;
    const shares = new OfficeShareLinks(API, ORIGIN, async (_, init) => init.method === "POST"
      ? response({ invite, link: { ...LINK, token: TOKEN } }, 201) : response({ links: [] }),
      async () => { writes++; await denied(); });
    await shares.open(OFFICE, kind); await shares.makeLink();
    assert.ok(shares.snapshot.manual);
    await shares.copyLink();
    assert.equal(writes, 1);
    assert.equal(shares.snapshot.manual, null);
    assert.equal(shares.snapshot.error, "invite.ended");
    await shares.makeLink();
    assert.ok(shares.snapshot.manual);
    await shares.open(OFFICE);
    assert.equal(shares.snapshot.manual, null);
    assert.deepEqual(shares.snapshot.links, []);
    assert.equal(shares.snapshot.kind, "once");
  });
}
test("expired data never reaches the clipboard or the list, even during one opening", async context => {
  const end = Date.parse(ONCE.expiresAt);
  context.mock.method(Date, "now", () => end - 1);
  const shares = new OfficeShareLinks(API, ORIGIN, async (_, init) => init.method === "POST"
    ? response({ invite }, 201) : response({ links: [ONCE] }), denied);
  await shares.open(OFFICE); await shares.makeLink();
  assert.ok(shares.snapshot.manual);
  context.mock.method(Date, "now", () => end);
  shares.expire();
  assert.equal(shares.snapshot.manual, null);
  assert.deepEqual(shares.snapshot.links, []);
  await shares.refreshLinks(); await shares.makeLink();
  assert.deepEqual(shares.snapshot.links, []);
  assert.equal(shares.snapshot.manual, null);
  assert.equal(shares.snapshot.error, "share.oneNotMade");
});
test("without a request of its own the dialog uses the browser's fetch, which refuses to be called as a method", async context => {
  const urls: string[] = [];
  const browserFetch = function (this: unknown, url: string) {
    if (this !== undefined && this !== globalThis) throw new TypeError("Illegal invocation");
    urls.push(url);
    return url.endsWith("/invites") ? response({ invite }, 201) : response({ links: [] });
  };
  context.mock.method(globalThis, "fetch", browserFetch as never);
  const shares = new OfficeShareLinks(API, ORIGIN, undefined, denied);
  await shares.open(OFFICE); await shares.makeLink();
  assert.equal(shares.snapshot.error, null);
  assert.equal(shares.snapshot.manual?.url, ORIGIN + "/join/" + TOKEN);
  assert.deepEqual(urls, [API + "/offices/office-a/share-links", API + "/offices/office-a/invites"]);
});
test("only a listed kind and id can be revoked, failure is retryable and success clears the address", async () => {
  let fail = true, deletes = 0;
  const shares = new OfficeShareLinks(API, ORIGIN, async (_url, init) => {
    if (init.method === "POST") return response({ link: { ...LINK, token: TOKEN } }, 201);
    if (init.method === "DELETE") { deletes++; return fail ? response({}, 503) : new Response(null, { status: 204 }); }
    return response({ links: [ONCE] });
  }, denied);
  await shares.open(OFFICE, "many"); await shares.makeLink();
  await shares.revokeLink(ONCE.id, "many");
  assert.equal(deletes, 0);
  await shares.revokeLink(LINK.id, "many");
  assert.deepEqual(shares.snapshot.links, [LINK, ONCE]);
  assert.ok(shares.snapshot.manual);
  assert.equal(shares.snapshot.error, "share.notClosed");
  fail = false;
  await shares.revokeLink(LINK.id, "many");
  assert.equal(shares.snapshot.closed, true);
  assert.deepEqual(shares.snapshot.links, [ONCE]);
  assert.equal(shares.snapshot.manual, null);
});
test("close sends the row's kind even when both links have the same id, and retires only its own address", async () => {
  for (const kind of ["once", "many"] as const) {
    const many = { ...LINK, id: ONCE.id };
    const requests: { url: string; init: RequestInit }[] = [];
    const shares = new OfficeShareLinks(API, ORIGIN, async (url, init) => {
      if (init.method === "GET") return response({ links: [many] });
      if (init.method === "POST") return response({ invite }, 201);
      requests.push({ url, init });
      return new Response(null, { status: 204 });
    }, denied);
    await shares.open(OFFICE);
    await shares.makeLink();
    await shares.revokeLink(ONCE.id, kind);
    assert.deepEqual(requests, [{ url: API + "/offices/office-a/share-links/1?kind=" + kind, init: {
      method: "DELETE", credentials: "include",
    } }]);
    assert.deepEqual(shares.snapshot.links.map(link => link.kind), [kind === "once" ? "many" : "once"]);
    assert.equal(shares.snapshot.manual?.id ?? null, kind === "once" ? null : ONCE.id);
    assert.equal(shares.snapshot.error, null);
    assert.equal(shares.snapshot.closed, true);
  }
});
test("closed or replaced offices ignore late responses and duplicate creation clicks", async () => {
  let resolve!: (response: Response) => void;
  const pending = new Promise<Response>(finish => { resolve = finish; });
  let posts = 0, writes = 0;
  const shares = new OfficeShareLinks(API, ORIGIN, async (_url, init) => {
    if (init.method === "GET") return response({ links: [] });
    posts += 1; return pending;
  }, async () => { writes++; });
  await shares.open(OFFICE);
  const creating = shares.makeLink();
  assert.equal(shares.snapshot.busy, "creating");
  await shares.makeLink();
  assert.equal(posts, 1);
  shares.close();
  resolve(new Response(JSON.stringify({ invite }), { status: 201 }));
  await creating;
  assert.equal(shares.snapshot.office, null);
  assert.equal(shares.snapshot.manual, null);
  assert.equal(writes, 0);
});
test("list errors stay retryable and ordinary members cannot open management", async () => {
  let calls = 0;
  const shares = new OfficeShareLinks(API, ORIGIN, async () => { calls++; throw new TypeError("offline"); });
  await shares.open({ ...OFFICE, role: "user" }); await shares.makeLink();
  assert.equal(shares.snapshot.office, null);
  assert.equal(calls, 0);
  await shares.open(OFFICE);
  assert.equal(shares.snapshot.error, "share.notLoaded");
  assert.equal(shares.snapshot.busy, null);
  await shares.refreshLinks();
  assert.equal(calls, 2);
});
test("old list and revoke completions cannot replace another office or expose its previous link", async () => {
  for (const delayedMethod of ["GET", "DELETE"]) {
    let finish!: (value: Response) => void;
    const delayed = new Promise<Response>(resolve => { finish = resolve; });
    let delay = false;
    const shares = new OfficeShareLinks(API, ORIGIN, async (_url, init) => {
      if (delay && init.method === delayedMethod) return delayed;
      return response({ links: [LINK] });
    });
    await shares.open(OFFICE);
    delay = true;
    const previous = delayedMethod === "GET" ? shares.refreshLinks() : shares.revokeLink(LINK.id, "many");
    delay = false;
    await shares.open({ ...OFFICE, id: "office-b", name: "Another office" });
    finish(delayedMethod === "GET" ? new Response(JSON.stringify({ links: [] })) : new Response(null, { status: 204 }));
    await previous;
    assert.equal(shares.snapshot.office?.id, "office-b");
    assert.deepEqual(shares.snapshot.links, [LINK]);
    assert.equal(shares.snapshot.manual, null);
  }
});
test("server refusal discards the displayed address and prevents a further POST", async () => {
  let refused = false, posts = 0;
  const shares = new OfficeShareLinks(API, ORIGIN, async (_, init) => {
    if (init.method === "POST") { posts++; return response({ invite }, 201); }
    return refused ? response({}, 403) : response({ links: [] });
  }, denied);
  await shares.open(OFFICE); await shares.makeLink();
  assert.ok(shares.snapshot.manual);
  refused = true;
  await shares.refreshLinks();
  assert.equal(shares.snapshot.manual, null);
  assert.equal(shares.snapshot.error, "state.noRight");
  await shares.makeLink();
  assert.equal(posts, 1);
});
test("malformed creation responses cannot produce a share URL and permit retry", async () => {
  let valid = false;
  const shares = new OfficeShareLinks(API, ORIGIN, async (_url, init) =>
    init.method === "POST" ? response({ link: { ...LINK, token: valid ? TOKEN : "invalid" } }, 201) : response({ links: [] }), denied);
  await shares.open(OFFICE, "many"); await shares.makeLink();
  assert.equal(shares.snapshot.manual, null);
  assert.equal(shares.snapshot.error, "share.notMade");
  assert.equal(shares.snapshot.busy, null);
  valid = true;
  await shares.makeLink();
  assert.ok(shares.snapshot.manual);
});

test("a quiet read cannot block creation or erase the new link, then consumption retires its confirmation", async () => {
  let answer!: (result: Response) => void;
  let delay = false;
  const shares = new OfficeShareLinks(API, ORIGIN, async (_, init) => {
    if (init.method === "POST") return response({ invite }, 201);
    return delay ? new Promise<Response>(resolve => { answer = resolve; }) : response({ links: [] });
  }, async () => {});
  await shares.open(OFFICE);
  delay = true;
  const old = shares.refreshLinks(true);
  assert.equal(shares.snapshot.busy, null);
  await shares.makeLink();
  answer(await response({ links: [] }));
  await old;
  assert.equal(shares.snapshot.copiedId, ONCE.id);
  assert.equal(shares.snapshot.links.length, 1);
  delay = false;
  await shares.refreshLinks(true);
  assert.equal(shares.snapshot.copiedId, null);
  assert.equal(shares.snapshot.error, "invite.ended");
  assert.deepEqual(shares.snapshot.links, []);
});
