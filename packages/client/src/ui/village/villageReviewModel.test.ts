import assert from "node:assert/strict";
import test from "node:test";
import type { VillagePreview } from "@gammyverse/shared";
import {
  villageHistoryDate,
  villageIssueHasCapacity,
  villageReviewGroups,
  villageShelfGroups,
} from "./villageReviewModel";
test("review groups keep actual names and capacity without inventing a blocking decision", () => {
  const issues = [
    { kind: "room", id: "old", name: "Whale" },
    { kind: "team", id: "team-1", name: "Sales", required: 15, available: 14 },
  ] as const;
  const groups = villageReviewGroups({ issues: [...issues] } as VillagePreview);
  assert.deepEqual(
    groups.map((group) => group.kind),
    ["team", "room"],
  );
  assert.equal(groups[0].items[0], issues[1]);
  assert.equal(villageIssueHasCapacity(issues[0]), false);
  assert.equal(villageIssueHasCapacity(issues[1]), true);
});
test("shelf review groups by asset and keeps every ID including an earlier shelf", () => {
  const items = [
    { id: "previous", asset: "old-asset" },
    { id: "unplaced", asset: "old-asset" },
    { id: "second", asset: "other-asset" },
  ];
  const groups = villageShelfGroups(items, "en", "Older object");
  assert.deepEqual(
    groups.map((group) => group.ids),
    [["previous", "unplaced"], ["second"]],
  );
  assert.equal(groups[0].name, "Older object");
  assert.equal(items.length, 3);
});
test("history dates work in both languages and malformed dates do not break management", () => {
  const entry = {
    id: "1",
    kind: "original" as const,
    createdAt: "2026-12-27T00:00:00Z",
    transferVersion: 1,
  };
  assert.ok(villageHistoryDate(entry, "en").includes("2026"));
  assert.ok(villageHistoryDate(entry, "th").length > 10);
  assert.equal(villageHistoryDate({ ...entry, createdAt: "bad" }, "en"), "—");
});

test("review and return focus scroll only the dialog body and keep the page and Close in place", async () => {
  const { focusVillageElement } = await import("./villageFocus");
  const body = { scrollTop: 120, getBoundingClientRect: () => ({ top: 100 }) },
    page = { scrollTop: 17 },
    focus: unknown[] = [];
  const element = {
    focus: (options: unknown) => focus.push(options),
    closest: (selector: string) => {
      assert.equal(selector, ".calm-dialog-body");
      return body;
    },
    getBoundingClientRect: () => ({ top: 260 }),
    scrollIntoView: () => {
      throw Error("outer scroll is forbidden");
    },
  };
  focusVillageElement(element as unknown as HTMLElement);
  assert.equal(body.scrollTop, 272);
  assert.equal(page.scrollTop, 17);
  assert.deepEqual(focus, [{ preventScroll: true }]);
});
