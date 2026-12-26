import assert from "node:assert/strict";
import test from "node:test";
import {
  ROOM_PROP_CATALOG,
  canPlaceFromShelf,
  type RoomLayout,
  type RoomLayoutProp,
  type VillagePreview,
  type VillageStatus,
  type VillageVersions,
} from "@gammyverse/shared";
import { PlainError } from "../entry/plainRequest";
import { VillageOffice, ownsVillageOffice } from "./villageOffice";
import { villageApi, type VillageApi } from "./villageClient";

const versions: VillageVersions = {
  configVersion: 4,
  desksVersion: 5,
  propsVersion: 6,
  transferVersion: 0,
  people: 4,
  bookedRooms: ["meeting-a"],
  reservations: 1,
};
const layout: RoomLayout = {
  version: 1,
  walls: [],
  doors: [],
  zones: [],
  props: [],
  dimensions: { width: 40, depth: 40 },
};
const original: VillageStatus = { state: "original", versions, shelfCount: 0 };
const moved: VillageStatus = {
  state: "village",
  versions: { ...versions, transferVersion: 1 },
  shelfCount: 1,
};
const preview: VillagePreview = {
  action: "move",
  language: "th",
  versions,
  layout,
  desks: 4,
  ownedDesks: 2,
  bookings: 1,
  placed: 2,
  shelfCount: 1,
};
const prop = (asset: string): RoomLayoutProp => ({
  id: "older-id-without-prop-prefix",
  asset,
  x: 1,
  z: 2,
  rotation: 0,
  collision: true,
  width: 1,
  depth: 1,
});
const compatible = ROOM_PROP_CATALOG.map((definition) =>
  prop(definition.asset),
).find(canPlaceFromShelf)!;
const flush = async () => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};
function fixture() {
  let status = original,
    items = [compatible],
    writes = 0,
    placements = 0;
  const committed: VillageStatus[] = [];
  const api: VillageApi = {
    status: async () => status,
    preview: async (language) => ({ ...preview, language }),
    shelf: async () => ({ versions: status.versions, items }),
    switch: async (input) => {
      writes++;
      assert.equal(input.versions, versions);
      status = moved;
      return status;
    },
    place: async (input) => {
      placements++;
      assert.equal(input.propId, compatible.id);
      assert.equal(input.versions, status.versions);
      items = [];
      status = {
        ...status,
        shelfCount: 0,
        placedProp: { id: compatible.id, x: 3, z: 4 },
      };
      return status;
    },
  };
  const office = new VillageOffice(api, (value) => committed.push(value));
  return {
    api,
    office,
    committed,
    writes: () => writes,
    placements: () => placements,
    setStatus: (next: VillageStatus) => {
      status = next;
    },
    setItems: (next: RoomLayoutProp[]) => {
      items = next;
    },
  };
}

test("actual owner identity includes an owning maintainer but excludes every other role holder", () => {
  assert.equal(ownsVillageOffice("mia", "mia"), true);
  assert.equal(ownsVillageOffice("mia", "admin"), false);
  assert.equal(ownsVillageOffice("mia", "maintainer"), false);
});
test("previewing and Escape do not mutate the office; confirmation sends only its server versions", async () => {
  const f = fixture();
  await f.office.load();
  await f.office.preview("th");
  assert.equal(f.writes(), 0);
  assert.equal(f.office.beforeClose(), true);
  assert.equal(f.office.read().preview, null);
  assert.equal(f.office.beforeClose(), false);
  await f.office.preview("th");
  await f.office.confirm();
  assert.equal(f.writes(), 1);
  assert.equal(f.office.read().status?.state, "village");
  assert.equal(f.committed.length, 1);
});
test("a submitted move cannot be cancelled or repeated while waiting", async () => {
  const f = fixture();
  let finish!: (status: VillageStatus) => void;
  f.api.switch = () =>
    new Promise((resolve) => {
      finish = resolve;
    });
  await f.office.preview("th");
  const first = f.office.confirm();
  assert.equal(f.office.beforeClose(), true);
  assert.equal(f.office.read().preview?.action, "move");
  await f.office.confirm();
  finish(moved);
  await first;
  assert.equal(f.office.read().pending, null);
  assert.equal(f.committed.length, 1);
});
test("a lost mutation reply rereads status without claiming success or sending again", async () => {
  const f = fixture();
  let writes = 0;
  f.api.switch = async () => {
    writes++;
    f.setStatus(moved);
    throw new PlainError("reply lost", { kind: "away" });
  };
  await f.office.preview("th");
  await f.office.confirm();
  await f.office.confirm();
  assert.equal(writes, 1);
  assert.equal(f.office.read().problem, "unknown");
  assert.equal(f.office.read().notice, "read");
  assert.equal(f.office.read().status?.state, "village");
  assert.equal(f.office.read().preview, null);
  assert.equal(f.committed.length, 0);
});
test("an unknown outcome with failed readback blocks another write until state is read", async () => {
  const f = fixture();
  f.api.switch = async () => {
    throw new PlainError("offline", { kind: "offline" });
  };
  f.api.status = async () => {
    throw new Error("offline");
  };
  await f.office.preview("th");
  await f.office.confirm();
  const kept = f.office.read().preview;
  assert.ok(kept);
  assert.equal(f.office.read().problem, "unknown");
  await f.office.confirm();
  assert.equal(f.office.read().preview, kept);
  f.api.status = async () => original;
  await f.office.load();
  assert.equal(f.office.read().preview, null);
  assert.equal(f.office.read().problem, null);
});
test("stale confirmation loads current state and requires a fresh preview", async () => {
  const f = fixture();
  f.api.switch = async () => {
    throw new PlainError("stale", {
      kind: "refused",
      answer: { code: "stale" },
    });
  };
  await f.office.preview("th");
  await f.office.confirm();
  assert.equal(f.office.read().problem, "stale");
  assert.equal(f.office.read().preview, null);
});
test("shelf placement accepts legacy IDs, keeps unsupported items, and uses only returned server coordinates", async () => {
  const f = fixture();
  f.setStatus(moved);
  await f.office.load();
  await f.office.place("missing", "unknown");
  assert.equal(f.placements(), 0);
  await f.office.place(compatible.id, "Plant");
  assert.equal(f.placements(), 1);
  assert.equal(f.office.read().shelf?.items.length, 0);
  assert.deepEqual(f.office.read().placed, { id: compatible.id, x: 3, z: 4 });
});
test("no-space retains the shelf item and the confirmation remains honest", async () => {
  const f = fixture();
  f.setStatus(moved);
  f.api.place = async () => {
    throw new PlainError("no space", {
      kind: "refused",
      answer: { code: "no-space" },
    });
  };
  await f.office.load();
  await f.office.place(compatible.id, "Plant");
  assert.equal(f.office.read().shelf?.items.length, 1);
  assert.equal(f.office.read().problem, "no-space");
  assert.equal(f.office.read().notice, null);
});
test("disposed reads cannot update another office; development remount can load again", async () => {
  const f = fixture();
  let finish!: (value: VillageStatus) => void;
  f.api.status = () =>
    new Promise((resolve) => {
      finish = resolve;
    });
  const reading = f.office.load();
  f.office.dispose();
  finish(original);
  await reading;
  assert.equal(f.office.read().status, null);
  f.api.status = async () => original;
  f.office.start();
  await flush();
  assert.equal(f.office.read().status?.state, "original");
});
test("real HTTP requests never submit layout or object coordinates and preserve version objects", async () => {
  const calls: { url: string; body: unknown }[] = [];
  const api = villageApi("https://test.invalid", "test-office", (async (
    input,
    init,
  ) => {
    calls.push({
      url: String(input),
      body: init?.body ? JSON.parse(String(init.body)) : null,
    });
    return Response.json(original);
  }) as typeof fetch);
  await api.preview("en");
  await api.switch({ action: "move", language: "th", versions });
  await api.place({ versions, propId: compatible.id });
  assert.match(calls[0]!.url, /\/village\/preview\?language=en$/);
  assert.deepEqual(calls[1]!.body, {
    action: "move",
    language: "th",
    versions,
  });
  assert.deepEqual(calls[2]!.body, { versions, propId: compatible.id });
});

test("unsupported shelf types stay on the shelf without sending a placement", async () => {
  const f = fixture();
  const older = prop("unknown-legacy-asset");
  f.setItems([older]);
  f.setStatus(moved);
  await f.office.load();
  await f.office.place(older.id, "Unknown");
  assert.equal(f.placements(), 0);
  assert.deepEqual(f.office.read().shelf?.items, [older]);
});
test("restore and return submit the preview's action, never a fresh replacement move", async () => {
  const f = fixture();
  const actions: string[] = [];
  for (const action of ["restore", "return"] as const) {
    f.api.preview = async (language) => ({ ...preview, language, action });
    f.api.switch = async (input) => {
      actions.push(input.action);
      return input.action === "restore"
        ? { ...original, state: "restored" }
        : moved;
    };
    await f.office.preview("en");
    await f.office.confirm();
  }
  assert.deepEqual(actions, ["restore", "return"]);
});
test("a local map refresh failure does not misreport a confirmed server commit", async () => {
  const f = fixture();
  const office = new VillageOffice(f.api, () => {
    throw new Error("office line lost");
  });
  await office.preview("th");
  await office.confirm();
  assert.equal(office.read().notice, "move");
  assert.equal(office.read().problem, null);
});

test("the village entry limit is shown without claiming a move or losing the original layout", async () => {
  const f = fixture();
  f.api.switch = async () => {
    throw new PlainError("limit", {
      kind: "refused",
      status: 429,
      answer: { code: "switch-limit" },
    });
  };
  await f.office.load();
  await f.office.preview("th");
  await f.office.confirm();
  assert.equal(f.office.read().problem, "switch-limit");
  assert.equal(f.office.read().status?.state, "original");
  assert.equal(f.committed.length, 0);
  assert.equal(f.office.read().pending, null);
});

test("explicit ten-team previews and history retain their server keys on confirmation", async () => {
  const calls: unknown[] = [];
  const api: VillageApi = {
    status: async () => ({
      ...original,
      state: "native",
      history: [
        {
          id: "123",
          kind: "original",
          createdAt: "2026-12-27T00:00:00Z",
          transferVersion: 1,
        },
      ],
    }),
    shelf: async () => ({ versions, items: [] }),
    preview: async (language, _signal, selection) => {
      calls.push(selection);
      return {
        ...preview,
        language,
        action: selection?.action ?? "move",
        ...(selection?.action === "history"
          ? { archiveId: selection.archiveId }
          : {}),
        previewKey: "a".repeat(64),
      };
    },
    switch: async (input) => {
      calls.push(input);
      return moved;
    },
    place: async () => moved,
  };
  const office = new VillageOffice(api);
  office.start();
  await flush();
  await office.preview("en", { action: "expand" });
  assert.deepEqual(office.read().selection, { action: "expand" });
  await office.confirm();
  assert.deepEqual(calls[1], {
    action: "expand",
    language: "en",
    versions,
    previewKey: "a".repeat(64),
  });
  await office.preview("th", { action: "history", archiveId: "123" });
  await office.confirm();
  assert.deepEqual(calls[3], {
    action: "history",
    language: "th",
    versions,
    archiveId: "123",
    previewKey: "a".repeat(64),
  });
});
test("blocked previews and missing new-action keys never submit a switch", async () => {
  for (const extra of [
    { blocked: "desks" },
    { blocked: "bookings" },
    { blocked: "limit" },
    { previewKey: undefined },
  ] as const) {
    let writes = 0;
    const api: VillageApi = {
      status: async () => original,
      shelf: async () => ({ versions, items: [] }),
      preview: async (language) => ({
        ...preview,
        language,
        action: "expand",
        previewKey: "a".repeat(64),
        ...extra,
      }),
      switch: async () => {
        writes++;
        return moved;
      },
      place: async () => moved,
    };
    const office = new VillageOffice(api);
    await office.preview("en", { action: "expand" });
    await office.confirm();
    assert.equal(writes, 0);
  }
});
test("preview transport includes explicit action and archive and never submits map coordinates", async () => {
  const calls: { url: string; body: unknown }[] = [];
  const fetcher: typeof fetch = async (url, init) => {
    calls.push({
      url: String(url),
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    });
    return Response.json(preview);
  };
  const api = villageApi("https://office.test", "my office", fetcher);
  await api.preview("en", undefined, { action: "expand" });
  await api.preview("th", undefined, { action: "history", archiveId: "123" });
  assert.equal(new URL(calls[0].url).searchParams.get("action"), "expand");
  assert.equal(new URL(calls[1].url).searchParams.get("archiveId"), "123");
  await api.switch({
    action: "history",
    archiveId: "123",
    previewKey: "key",
    language: "th",
    versions,
  });
  assert.deepEqual(calls[2].body, {
    action: "history",
    archiveId: "123",
    previewKey: "key",
    language: "th",
    versions,
  });
  assert.ok(
    calls.every(
      (call) => !String(JSON.stringify(call.body)).includes('"layout"'),
    ),
  );
});

test("an older server ignoring expand or history selection can never authorize a different move", async () => {
  for (const [selection, response] of [
    [{ action: "expand" }, { ...preview, action: "move" }],
    [
      { action: "history", archiveId: "123" },
      {
        ...preview,
        action: "history",
        archiveId: "999",
        previewKey: "a".repeat(64),
      },
    ],
    [
      { action: "expand" },
      { ...preview, action: "expand", previewKey: "not-a-preview-key" },
    ],
  ] as const) {
    let writes = 0;
    const api: VillageApi = {
      status: async () => original,
      shelf: async () => ({ versions, items: [] }),
      preview: async (language) => ({ ...response, language }),
      switch: async () => {
        writes++;
        return moved;
      },
      place: async () => moved,
    };
    const office = new VillageOffice(api);
    await office.preview("en", selection);
    await office.confirm();
    assert.equal(writes, 0);
    assert.equal(office.read().preview, null);
    assert.equal(office.read().problem, "invalid");
  }
});

test("capacity-blocked previews without a key show reasons but can never switch", async () => {
  for (const blocked of ["limit", "desks", "bookings"] as const) {
    let writes = 0;
    const response = {
      ...preview,
      action: "expand" as const,
      blocked,
      issues: [
        {
          kind: "desk" as const,
          id: "desks",
          name: "",
          required: 150,
          available: 140,
        },
      ],
    };
    const api: VillageApi = {
      status: async () => original,
      shelf: async () => ({ versions, items: [] }),
      preview: async (language) => ({ ...response, language }),
      switch: async () => {
        writes++;
        return moved;
      },
      place: async () => moved,
    };
    const office = new VillageOffice(api);
    await office.preview("en", { action: "expand" });
    assert.equal(office.read().preview?.blocked, blocked);
    assert.equal(office.read().problem, null);
    await office.confirm();
    assert.equal(writes, 0);
  }
});
test("blocked preview exceptions still reject invalid versions or a different selection", async () => {
  for (const response of [
    {
      ...preview,
      action: "expand" as const,
      blocked: "limit" as const,
      versions: { ...versions, configVersion: 0 },
    },
    { ...preview, action: "move" as const, blocked: "limit" as const },
  ]) {
    let writes = 0;
    const api: VillageApi = {
      status: async () => original,
      shelf: async () => ({ versions, items: [] }),
      preview: async (language) => ({ ...response, language }),
      switch: async () => {
        writes++;
        return moved;
      },
      place: async () => moved,
    };
    const office = new VillageOffice(api);
    await office.preview("en", { action: "expand" });
    await office.confirm();
    assert.equal(writes, 0);
    assert.equal(office.read().preview, null);
    assert.equal(office.read().problem, "invalid");
  }
});
