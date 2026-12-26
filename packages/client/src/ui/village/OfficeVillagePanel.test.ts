import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  VILLAGE_SHELF_NAME,
  ROOM_PROP_CATALOG,
  canPlaceFromShelf,
  type RoomLayoutProp,
  type RoomLayout,
  type VillageShelf as Shelf,
} from "@gammyverse/shared";
Object.assign(globalThis, { React });
const { OfficeVillagePanel } = await import("./OfficeVillagePanel");
const { VillageShelf } = await import("./VillageShelf");
const { VillagePreviewMap } = await import("./VillagePreviewMap");
test("the management section is absent for every non-owner, including a maintainer", () => {
  const props = {
    endpoint: "",
    officeId: "test",
    ownerUsername: "mia",
    username: "maintainer",
    onChanged() {},
  };
  assert.equal(
    renderToStaticMarkup(React.createElement(OfficeVillagePanel, props)),
    "",
  );
  assert.match(
    renderToStaticMarkup(
      React.createElement(OfficeVillagePanel, { ...props, username: "mia" }),
    ),
    /Office layout/,
  );
});
test("the shelf retains its exact name and unknown legacy objects without discard actions", () => {
  const shelf: Shelf = {
    versions: {
      configVersion: 1,
      desksVersion: 1,
      propsVersion: 1,
      transferVersion: 1,
      people: 1,
      bookedRooms: [],
      reservations: 0,
    },
    items: [
      {
        id: "old-any-id",
        asset: "unknown-old-model",
        x: 0,
        z: 0,
        rotation: 0,
        width: 1,
        depth: 1,
        collision: true,
      },
    ],
  };
  const html = renderToStaticMarkup(
    React.createElement(VillageShelf, {
      shelf,
      busy: false,
      unknown: false,
      place() {},
    }),
  );
  assert.ok(html.includes(VILLAGE_SHELF_NAME));
  assert.match(html, /unknown-old-model/);
  assert.match(html, /cannot be placed/);
  assert.doesNotMatch(html, />Delete<|>Discard<|Place in a free spot/);
});
test("the server target is presented as a passive two-dimensional map", () => {
  const layout: RoomLayout = {
    version: 1,
    zones: [],
    walls: [],
    doors: [],
    props: [],
    dimensions: { width: 40, depth: 40 },
  };
  const html = renderToStaticMarkup(
    React.createElement(VillagePreviewMap, { layout }),
  );
  assert.match(html, /<svg/);
  assert.match(html, /role="img"/);
  assert.match(html, /Room areas/);
  assert.match(html, /Desks in team rooms/);
  assert.match(html, /Objects/);
  assert.doesNotMatch(html, /<canvas|<button/);
});

test("office management exposes migration only to the actual owner, including an owning maintainer", async () => {
  const { ManageOfficeDialog } = await import("../lobby/ManageOfficeDialog");
  const props = {
    endpoint: "",
    office: {
      id: "test",
      name: "Test office",
      ownerUsername: "mia",
      role: "maintainer" as const,
    },
    username: "mia",
    onClose() {},
    onChange() {},
    onDeleted() {},
    onInvited() {},
  };
  assert.match(
    renderToStaticMarkup(React.createElement(ManageOfficeDialog, props)),
    /Office layout/,
  );
  assert.doesNotMatch(
    renderToStaticMarkup(
      React.createElement(ManageOfficeDialog, {
        ...props,
        username: "different-maintainer",
      }),
    ),
    /Office layout/,
  );
});

test("large shelves prioritize customized and owner-added objects with stable ordering", async () => {
  const { villageShelfRows } = await import("./villageShelfRows");
  const item = (id: string, asset: string): RoomLayoutProp => ({
    id,
    asset,
    x: 0,
    z: 0,
    width: 1,
    depth: 1,
    collision: true,
    rotation: 0,
  });
  const asset = ROOM_PROP_CATALOG.find((definition) =>
    canPlaceFromShelf(item("test", definition.asset)),
  )!.asset;
  const note = (id: string, title: string) => ({
    ...item(id, asset),
    interaction: { kind: "note" as const, title, text: "PRIVATE-NOTE-BODY" },
  });
  const items = [
    item("auto-unavailable", "unavailable-legacy"),
    item("auto-first", asset),
    item("prop-b", "unavailable-legacy"),
    note("custom-z", "Weekly planning"),
    item("prop-a", asset),
    note("custom-a", "Team decisions"),
    item("auto-second", asset),
  ];
  const before = items.map((prop) => prop.id);
  const rows = villageShelfRows(items, "en", "Older object", "");
  assert.deepEqual(
    rows.map((row) => row.prop.id),
    [
      "custom-z",
      "custom-a",
      "prop-b",
      "prop-a",
      "auto-first",
      "auto-second",
      "auto-unavailable",
    ],
  );
  assert.deepEqual(
    items.map((prop) => prop.id),
    before,
    "server shelf order is never mutated",
  );
  assert.deepEqual(
    villageShelfRows(items, "en", "Older object", "TEAM DECISIONS").map(
      (row) => row.prop.id,
    ),
    ["custom-a"],
  );
  assert.deepEqual(
    villageShelfRows(items, "en", "Older object", "prop-b").map(
      (row) => row.prop.id,
    ),
    ["prop-b"],
  );
  assert.equal(
    villageShelfRows(items, "en", "Older object", "PRIVATE-NOTE-BODY").length,
    0,
  );
});
test("shelf labels distinguish titled objects while keeping note bodies and raw URLs private", () => {
  const item = (id: string, asset: string): RoomLayoutProp => ({
    id,
    asset,
    x: 0,
    z: 0,
    width: 1,
    depth: 1,
    collision: true,
    rotation: 0,
  });
  const asset = ROOM_PROP_CATALOG.find((definition) =>
    canPlaceFromShelf(item("test", definition.asset)),
  )!.asset;
  const items = [
    {
      ...item("prop-private-first", asset),
      interaction: {
        kind: "note" as const,
        title: "Weekly planning",
        text: "PRIVATE-NOTE-BODY",
      },
    },
    {
      ...item("prop-private-second", asset),
      interaction: {
        kind: "link" as const,
        title: "Team reference",
        url: "https://private.invalid/never-display",
      },
    },
    {
      ...item("prop-private-third", "https://private.invalid/legacy"),
      interaction: {
        kind: "link" as const,
        title: "https://private.invalid/title",
        url: "https://private.invalid/never-display",
      },
    },
  ];
  const shelf: Shelf = {
    versions: {
      configVersion: 1,
      desksVersion: 1,
      propsVersion: 1,
      transferVersion: 1,
      people: 1,
      bookedRooms: [],
      reservations: 0,
    },
    items,
  };
  const html = renderToStaticMarkup(
    React.createElement(VillageShelf, {
      shelf,
      busy: false,
      unknown: false,
      place() {},
    }),
  );
  assert.match(
    html,
    /aria-label="Place [^"]*Weekly planning[^"]*in a free spot"/,
  );
  assert.match(
    html,
    /aria-label="Place [^"]*Team reference[^"]*in a free spot"/,
  );
  assert.doesNotMatch(
    html,
    /PRIVATE-NOTE-BODY|https:\/\/private\.invalid|prop-private-/,
  );
});

test("long shelf pages expose a live page heading before the new list", () => {
  const shelf: Shelf = {
    versions: {
      configVersion: 1,
      desksVersion: 1,
      propsVersion: 1,
      transferVersion: 1,
      people: 1,
      bookedRooms: [],
      reservations: 0,
    },
    items: Array.from({ length: 13 }, (_, index) => ({
      id: `old-${index}`,
      asset: "unknown-old-model",
      x: 0,
      z: 0,
      rotation: 0,
      collision: true,
      width: 1,
      depth: 1,
    })),
  };
  const html = renderToStaticMarkup(
    React.createElement(VillageShelf, {
      shelf,
      busy: false,
      unknown: false,
      place() {},
    }),
  );
  assert.match(
    html,
    /tabindex="-1" role="status" aria-live="polite">Page 1 of 2/,
  );
  assert.ok(
    html.indexOf('role="status"') <
      html.indexOf('class="calm-list village-shelf-list"'),
  );
});

test("blocked previews show actual desk and booking issues and every shelf identity", async () => {
  const { VillageMoveReview } = await import("./VillageMoveReview");
  const versions = {
    configVersion: 1,
    desksVersion: 1,
    propsVersion: 1,
    transferVersion: 0,
    people: 141,
    bookedRooms: ["old-room"],
    reservations: 1,
  };
  const preview = {
    action: "expand" as const,
    language: "en" as const,
    versions,
    previewKey: "a".repeat(64),
    layout: { version: 1 as const, zones: [], props: [], walls: [], doors: [] },
    desks: 140,
    ownedDesks: 140,
    bookings: 1,
    placed: 2,
    shelfCount: 2,
    blocked: "desks" as const,
    issues: [
      { kind: "desk" as const, id: "old-desk", name: "Alice desk" },
      {
        kind: "booking" as const,
        id: "old-room",
        name: "Whale review",
        required: 15,
        available: 14,
      },
    ],
    shelfItems: [
      { id: "previous-shelf", asset: "old-model" },
      { id: "new-unplaced", asset: "old-model" },
    ],
  };
  const html = renderToStaticMarkup(
    React.createElement(VillageMoveReview, {
      preview,
      status: { state: "original", versions, shelfCount: 0 },
      busy: false,
      writing: false,
      problem: null,
      heading: React.createRef<HTMLHeadingElement>(),
      cancel() {},
      confirm() {},
    }),
  );
  for (const text of [
    "Alice desk",
    "Whale review",
    "previous-shelf",
    "new-unplaced",
    "15",
    "14",
  ])
    assert.ok(html.includes(text), text);
  assert.match(html, /Items to review/);
  assert.ok(
    html.includes(`Unplaced objects will stay on ${VILLAGE_SHELF_NAME}.`),
  );
  assert.match(html, /aria-disabled="true"/);
});
test("pre-move history names each saved layout and only offers a preview", async () => {
  const { VillageHistory } = await import("./VillageHistory");
  const entries = Array.from({ length: 7 }, (_, i) => ({
    id: String(i + 1),
    kind: i ? ("village" as const) : ("ten-teams" as const),
    createdAt: "2026-12-27T00:00:00Z",
    transferVersion: 7 - i,
  }));
  const html = renderToStaticMarkup(
    React.createElement(VillageHistory, {
      entries,
      busy: false,
      preview() {
        throw Error("rendering must not move an office");
      },
    }),
  );
  for (const text of [
    "10-team village",
    "Village",
    "27 Dec 2026",
    "Page 1 of 2",
    "Preview this layout",
  ])
    assert.ok(html.includes(text), text);
});

test("capacity refusal names the real limits and aggregate counts without exposing office UUIDs", async () => {
  const { VillageMoveReview } = await import("./VillageMoveReview");
  const privateId = "00000000-1111-2222-3333-444444444444";
  const versions = {
    configVersion: 1,
    desksVersion: 1,
    propsVersion: 1,
    transferVersion: 0,
    people: 150,
    bookedRooms: [],
    reservations: 0,
  };
  const preview = {
    action: "expand" as const,
    language: "en" as const,
    versions,
    layout: { version: 1 as const, zones: [], props: [], walls: [], doors: [] },
    desks: 140,
    ownedDesks: 140,
    bookings: 0,
    placed: 0,
    shelfCount: 0,
    blocked: "limit" as const,
    issues: [
      {
        kind: "people" as const,
        id: privateId,
        name: "",
        required: 150,
        available: 140,
      },
      {
        kind: "desk" as const,
        id: "desks",
        name: "",
        required: 150,
        available: 140,
      },
    ],
  };
  const html = renderToStaticMarkup(
    React.createElement(VillageMoveReview, {
      preview,
      status: null,
      busy: false,
      writing: false,
      problem: null,
      heading: React.createRef<HTMLHeadingElement>(),
      cancel() {},
      confirm() {},
    }),
  );
  assert.ok(html.includes("10 teams"));
  assert.ok(html.includes("140"));
  assert.ok(html.includes("150"));
  assert.ok(html.includes("Your current office has not changed"));
  assert.ok(!html.includes(privateId));
  assert.ok(html.includes('aria-disabled="true"'));
});

test("blocked review puts claimed desk owners and booked room capacity above the map, apart from bulk issues", async () => {
  const { VillageMoveReview } = await import("./VillageMoveReview");
  const preview = {
    action: "history" as const,
    archiveId: "saved-small-office",
    language: "en" as const,
    versions: {
      configVersion: 1,
      desksVersion: 1,
      propsVersion: 1,
      transferVersion: 1,
      people: 1,
      bookedRooms: [],
      reservations: 1,
    },
    layout: { version: 1 as const, zones: [], props: [], walls: [], doors: [] },
    desks: 50,
    ownedDesks: 1,
    bookings: 1,
    placed: 0,
    shelfCount: 0,
    blocked: "desks" as const,
    issues: [
      ...Array.from({ length: 90 }, (_, index) => ({
        kind: "desk" as const,
        id: `extra-${index}`,
        name: "Extra desk",
      })),
      {
        kind: "desk" as const,
        id: "claimed-extra",
        name: "Engineering desk 14",
        ownerUsername: "mia",
      },
      {
        kind: "booking" as const,
        id: "whale",
        name: "Whale meeting",
        required: 15,
        available: 14,
      },
    ],
  };
  const html = renderToStaticMarkup(
    React.createElement(VillageMoveReview, {
      preview,
      status: null,
      busy: false,
      writing: false,
      problem: null,
      heading: React.createRef<HTMLHeadingElement>(),
      cancel() {},
      confirm() {},
    }),
  );
  const alert = html.match(/role="alert">([\s\S]*?)<\/div>/)?.[1] ?? "";
  assert.match(alert, /Engineering desk 14/);
  assert.match(alert, /Owned by mia/);
  assert.match(alert, /Whale meeting/);
  assert.match(alert, /Required 15/);
  assert.match(alert, /Available 14/);
  assert.doesNotMatch(alert, /Extra desk/);
  assert.match(html, /<details class="village-review-items">/);
  assert.ok(html.includes('aria-disabled="true"'));
});
