import assert from "node:assert/strict";
import test, { after } from "node:test";
import type { VillagePreview, VillageShelf, VillageStatus } from "@gammyverse/shared";
import { createTestDatabase, SKIP_WITHOUT_DATABASE } from "../infra/testDatabase.js";
import type { HttpRequest, HttpResponse } from "./middleware.js";

const skip = SKIP_WITHOUT_DATABASE;
const testDatabase = skip ? null : await createTestDatabase();
const { database, initializeDatabase, closeDatabase } = await import("../infra/db.js");
const { registerVillageEndpoints } = await import("./villageEndpoints.js");
after(async () => {
  await closeDatabase();
  await testDatabase?.remove();
});

type Handler = (req: HttpRequest, res: HttpResponse) => Promise<void>;
const path = "/offices/:officeId/village";
const officeId = "52a3955c-8583-4361-aa03-ebbb9717c755";
const versions = { configVersion: 1, desksVersion: 1, propsVersion: 1, transferVersion: 0, people: 2, bookedRooms: [], reservations: 0 };
const move = { action: "move", language: "en", versions };
const place = { propId: "pot", versions };

function routes() {
  const handlers = new Map<string, Handler>(),
    notified: string[] = [];
  const add = (method: string) => (url: string, handler: Handler) => handlers.set(method + url.slice(path.length), handler);
  const flags = { mapEditing: true, propEditing: true };
  let actor: string | null = "owner";
  registerVillageEndpoints(
    { get: add("GET"), post: add("POST") },
    async (id) => {
      // A separate connection must already see the committed state when realtime is told.
      const row = (await database!.query("SELECT state, transfer_version FROM app_office_village_states WHERE office_id=$1", [id])).rows[0];
      notified.push([id, row.state, row.transfer_version].join("/"));
    },
    {
      session: async () => (actor ? { username: actor } : null),
      flags: async () => flags,
      people: async () => [],
    },
  );
  async function request<T = { code: string }>(
    key: string,
    body?: unknown,
    language = "en",
    id = officeId,
    target: Record<string, unknown> = {},
  ) {
    let status = 200,
      answer: unknown,
      cache: string | undefined;
    const response = {
      setHeader(name: string, value: string) {
        if (name === "Cache-Control") cache = value;
      },
      status(code: number) {
        status = code;
        return this;
      },
      json(value: unknown) {
        answer = value;
      },
    } as HttpResponse;
    await handlers.get(key)!({ params: { officeId: id }, body, query: { language, ...target } } as unknown as HttpRequest, response);
    assert.equal(cache, "no-store");
    return { status, answer: answer as T };
  }
  return {
    flags,
    request,
    as: (username: string | null) => {
      actor = username;
    },
    notified,
    keys: [...handlers.keys()],
  };
}

test("every village route requires a session, including the original map and shelf previews", async () => {
  const h = routes();
  assert.deepEqual(h.keys.sort(), ["GET", "GET/preview", "GET/shelf", "POST", "POST/place"]);
  h.as(null);
  for (const key of h.keys) assert.equal((await h.request(key, move)).status, 401);
  assert.deepEqual(h.notified, []);
});

test("rejects client-supplied map, placement and identities before persistence, and respects both editing switches", async () => {
  const { request, flags, notified } = routes();
  assert.equal((await request("GET/preview", undefined, "fr")).status, 400);
  assert.equal((await request("GET", undefined, "en", "not-an-office")).status, 400);
  for (const add of [{ layout: {} }, { ownerUsername: "owner" }, { versions: {} }]) {
    assert.equal((await request("POST", { ...move, ...add })).status, 400);
  }
  assert.equal((await request("POST/place", { ...place, x: 10, z: 7 })).status, 400);
  flags.mapEditing = false;
  assert.equal((await request("GET/preview")).status, 423);
  assert.equal((await request("POST", move)).status, 423);
  flags.mapEditing = true;
  flags.propEditing = false;
  assert.equal((await request("POST", move)).status, 423);
  assert.equal((await request("POST/place", place)).status, 423);
  assert.deepEqual(notified, []);
});

test("repeated expensive preview and change requests share a per-person limit", async () => {
  const h = routes();
  h.flags.mapEditing = false;
  for (let i = 0; i < 10; i++) assert.equal((await h.request("GET/preview")).status, 423);
  assert.equal((await h.request("POST", move)).status, 429);
  h.as("member");
  assert.equal((await h.request("POST", move)).status, 423);
});

test("owner-only HTTP flow through PostgreSQL keeps both layouts and a shelf across repeated switches", { skip }, async () => {
  await initializeDatabase();
  await database!.query("INSERT INTO app_users(username,password_salt,password_hash) VALUES ('owner','x','x'),('admin','x','x')");
  await database!.query("INSERT INTO app_offices(id,name,owner_username) VALUES ($1,'Test move','owner')", [officeId]);
  await database!.query("INSERT INTO app_office_memberships(office_id,username,role) VALUES ($1,'admin','admin')", [officeId]);
  const desk = { id: "blue", kind: "private", name: "Blue", x: 9, z: 7, width: 5, depth: 5, color: "#5566ff", ownerUsername: "admin" };
  const pot = {
    id: "pot",
    asset: "gv-planter-long-lavender-walnut",
    x: -4,
    z: 5,
    rotation: 0,
    collision: true,
    width: 2,
    depth: 0.5,
    interaction: { kind: "note", title: "Hello", text: "Keep me" },
    custom: { source: "office" },
  };
  const legacy = { ...pot, id: "old", asset: "retired-model" };
  const config = { version: 1, layout: { version: 1, zones: [desk], props: [pot, legacy], doors: [], walls: [], editorData: [42] } };
  await database!.query("INSERT INTO app_office_map_layouts(office_id,config) VALUES ($1,$2::jsonb)", [officeId, JSON.stringify(config)]);
  const h = routes();
  h.as("admin");
  for (const key of h.keys) assert.equal((await h.request(key, key === "POST/place" ? place : move)).status, 403, key);
  h.as("owner");
  const { status, answer: preview } = await h.request<VillagePreview>("GET/preview", undefined, "th");
  assert.equal(status, 200);
  assert.deepEqual(preview.versions, versions);
  assert.equal(preview.ownedDesks, 1);
  assert.equal(preview.shelfCount, 2);
  const switched = await h.request<VillageStatus>("POST", { ...move, language: "th", versions: preview.versions });
  assert.equal(switched.status, 200);
  assert.equal(switched.answer.state, "village");
  assert.equal((await h.request("POST", move)).status, 409);
  const shelf = (await h.request<VillageShelf>("GET/shelf")).answer;
  assert.equal(shelf.items.length, 2);
  assert.deepEqual(
    shelf.items.find((item) => item.id === "old"),
    legacy,
  );
  assert.equal((await h.request("POST/place", { propId: "old", versions: shelf.versions })).answer.code, "no-space");
  assert.deepEqual(h.notified, [officeId + "/village/1"]);

  // A separate editor reused this ID for an object the current renderer cannot read.
  await database!.query("UPDATE app_office_props SET props=props || $2::jsonb,config_version=config_version+1 WHERE office_id=$1", [
    officeId,
    JSON.stringify([{ ...legacy, id: "pot" }]),
  ]);
  assert.equal((await h.request("POST/place", { ...place, versions: shelf.versions })).answer.code, "stale");
  const fresh = (await h.request<VillageShelf>("GET/shelf")).answer;
  const placed = await h.request<VillageStatus>("POST/place", { ...place, versions: fresh.versions });
  assert.equal(placed.status, 200);
  assert.equal(placed.answer.placedProp?.id, "prop-shelf-1");
  assert.equal(placed.answer.shelfCount, 1);
  assert.equal(placed.answer.versions.configVersion, fresh.versions.configVersion);
  const restored = await h.request<VillageStatus>("POST", { action: "restore", language: "en", versions: placed.answer.versions });
  assert.equal(restored.answer.state, "restored");
  assert.deepEqual((await h.request<VillageShelf>("GET/shelf")).answer.items, []);
  const original = (await database!.query("SELECT config FROM app_office_map_layouts WHERE office_id=$1", [officeId])).rows[0];
  assert.deepEqual(original.config, config);
  const back = await h.request<VillageStatus>("POST", { action: "return", language: "en", versions: restored.answer.versions });
  assert.equal(back.answer.state, "village");
  assert.deepEqual((await h.request<VillageShelf>("GET/shelf")).answer.items, [legacy]);
  const items = (await database!.query("SELECT props FROM app_office_props WHERE office_id=$1", [officeId])).rows[0]
    .props as (typeof pot)[];
  assert.deepEqual(items.find((item) => item.id === "prop-shelf-1")?.custom, pot.custom);
  assert.deepEqual(items.find((item) => item.id === "prop-shelf-1")?.interaction, pot.interaction);
  assert.equal(items.find((item) => item.id === "pot")?.asset, legacy.asset);
  assert.deepEqual(
    h.notified,
    ["village/1", "village/2", "restored/3", "village/4"].map((state) => officeId + "/" + state),
  );
});

function confirmation({ language, versions, action, previewKey, archiveId }: VillagePreview) {
  return { language, versions, action, ...(previewKey ? { previewKey } : {}), ...(archiveId ? { archiveId } : {}) };
}

test(
  "an owner must confirm the exact ten-team preview and can recover every earlier office using its own archive ID",
  { skip },
  async () => {
    await initializeDatabase();
    const id = "52a3955c-8583-4361-aa03-ebbb9717c756";
    const store = database!;
    await store.query(
      "INSERT INTO app_users(username,password_salt,password_hash) VALUES ('owner','x','x'),('admin','x','x') ON CONFLICT DO NOTHING",
    );
    await store.query("INSERT INTO app_offices(id,name,owner_username) VALUES ($1,'Move preview','owner')", [id]);
    await store.query("INSERT INTO app_office_memberships(office_id,username,role) VALUES ($1,'admin','admin')", [id]);
    const desk = {
      id: "desk-blue",
      kind: "private",
      name: "Blue",
      ownerUsername: "admin",
      x: 6,
      z: 7,
      width: 5,
      depth: 5,
      color: "#577ccc",
    };
    const meeting = { id: "booked-here", kind: "meeting", name: "Our room", x: -10, z: 7, width: 7, depth: 5, color: "#55cc77" };
    const item = { id: "old-item", asset: "discontinued-model", extra: { text: "Do not drop" } };
    const original = { version: 1, layout: { version: 1, zones: [desk, meeting], props: [item], doors: [], walls: [], futureData: 42 } };
    await store.query("INSERT INTO app_office_map_layouts(office_id,config) VALUES ($1,$2::jsonb)", [id, JSON.stringify(original)]);
    await store.query("INSERT INTO app_office_desks(office_id,zone_id,owner_username) VALUES ($1,'desk-blue','admin')", [id]);
    await store.query(
      "INSERT INTO app_office_meeting_reservations(office_id,zone_id,zone_name,title,attendee_count,created_by,starts_at,ends_at) VALUES($1,'booked-here','Our room','Planning',4,'owner',now()+interval '2 hours',now()+interval '3 hours')",
      [id],
    );
    const active = async () => (await store.query("SELECT config FROM app_office_map_layouts WHERE office_id=$1", [id])).rows[0]!.config;
    const claim = async () =>
      (
        await store.query(
          "SELECT id,zone_id,owner_username FROM app_office_desks WHERE office_id=$1 AND zone_id='desk-blue' AND retired_at IS NULL",
          [id],
        )
      ).rows[0];
    const oldClaim = await claim();
    const count = async () =>
      (await store.query("SELECT count(*)::int AS n FROM app_office_village_archives WHERE office_id=$1", [id])).rows[0].n;
    const expand = { action: "expand" };
    let h = routes();
    const preview = (params: Record<string, unknown>) => h.request<VillagePreview>("GET/preview", undefined, "th", id, params);
    const apply = (view: VillagePreview) => h.request<VillageStatus>("POST", confirmation(view), "th", id);
    const history = (archiveId: string) => preview({ action: "history", archiveId });

    h.as("admin");
    assert.equal((await preview(expand)).status, 403);
    h.as("owner");
    assert.equal((await preview({ ...expand, archiveId: "1" })).status, 400);
    assert.equal((await preview({ action: "history" })).status, 400);
    const first = await preview(expand);
    assert.equal(first.status, 200);
    assert.equal(first.answer.bookings, 1);
    assert.equal(first.answer.desks, 140);
    assert.equal(first.answer.ownedDesks, 1);
    assert.deepEqual(first.answer.shelfItems, [{ id: item.id, asset: item.asset }]);
    assert.equal(await count(), 0);
    assert.deepEqual(await active(), original);
    assert.equal((await h.request("POST", { ...confirmation(first.answer), previewKey: undefined }, "th", id)).status, 400);
    h.as("admin");
    assert.equal((await apply(first.answer)).status, 403);
    h.as("owner");
    assert.equal((await apply({ ...first.answer, language: "en" })).status, 409);
    // Same count and room, but not the booking size the owner reviewed.
    await store.query("UPDATE app_office_meeting_reservations SET attendee_count=6 WHERE office_id=$1", [id]);
    assert.equal((await apply(first.answer)).status, 409);
    assert.equal(await count(), 0);
    assert.deepEqual(await active(), original);
    const fresh = (await preview(expand)).answer;
    const moved = await apply(fresh);
    assert.equal(moved.status, 200);
    assert.equal(moved.answer.tenTeams, true);
    assert.equal(moved.answer.history?.[0]?.kind, "original");
    assert.deepEqual(await claim(), oldClaim);
    assert.equal(await count(), 1);
    const initial = moved.answer.history![0]!.id;
    assert.equal((await apply(fresh)).status, 409);
    assert.equal(h.notified.length, 1);
    assert.equal((await h.request<VillageShelf>("GET/shelf", undefined, "th", id)).answer.items[0]!.asset, item.asset);

    h = routes();
    // An edit made after moving must be in the outgoing archive, even on a move back to an older map.
    await store.query(
      "UPDATE app_office_map_layouts SET config=jsonb_set(config,'{editAfterMove}', 'true'),config_version=config_version+1 WHERE office_id=$1",
      [id],
    );
    const beforeUndo = await active();
    const undo = (await history(initial)).answer;
    const restored = await apply(undo);
    assert.equal(restored.status, 200);
    assert.equal(restored.answer.state, "restored");
    assert.deepEqual(await active(), original);
    assert.deepEqual(await claim(), oldClaim);
    assert.equal(restored.answer.history![0]!.kind, "ten-teams");
    const edited = restored.answer.history![0]!.id;
    const archive = (await history(edited)).answer;
    assert.equal(archive.placed, archive.layout.props.length);
    assert.ok(archive.placed > 0);
    assert.equal((await apply({ ...archive, archiveId: initial })).status, 409);
    const recovered = await apply(archive);
    assert.equal(recovered.status, 200);
    assert.deepEqual(await active(), beforeUndo);
    assert.deepEqual(await claim(), oldClaim);
    assert.equal(recovered.answer.history!.length, 3);
    assert.equal(
      (
        await store.query(
          "SELECT count(*)::int n FROM app_office_meeting_reservations WHERE office_id=$1 AND zone_id='booked-here' AND attendee_count=6 AND cancelled_at IS NULL",
          [id],
        )
      ).rows[0].n,
      1,
    );
  },
);
