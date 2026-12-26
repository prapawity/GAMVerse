import assert from "node:assert/strict";
import test from "node:test";
import { OfficeMapRead } from "./officeMapRead";
test("a read refresh applies the new saved map without accepting older desk owners", async () => {
  const applied: unknown[] = [];
  let value: unknown = {
    config: { fresh: true },
    configVersion: 2,
    desksVersion: 7,
  };
  const read = new OfficeMapRead(
    async () => value,
    () => 5,
    (map) => applied.push(map.config),
  );
  await read.refresh();
  value = { config: { stale: true }, configVersion: 1, desksVersion: 4 };
  await read.refresh();
  assert.deepEqual(applied, [{ fresh: true }]);
});
test("an old office read cannot replace a newer refresh when the transport ignores abort", async () => {
  const resolves: ((value: unknown) => void)[] = [],
    applied: unknown[] = [];
  const read = new OfficeMapRead(
    () => new Promise((resolve) => resolves.push(resolve)),
    () => 1,
    (map) => applied.push(map.config),
  );
  const first = read.refresh(),
    second = read.refresh();
  resolves[1]!({ config: { name: "latest" }, configVersion: 3, desksVersion: 3 });
  await second;
  resolves[0]!({ config: { name: "old" }, configVersion: 2, desksVersion: 2 });
  await first;
  assert.deepEqual(applied, [{ name: "latest" }]);
});
test("closing or switching offices drops late map reads, and invalid replies never clear a map", async () => {
  let finish!: (value: unknown) => void;
  const applied: unknown[] = [];
  const read = new OfficeMapRead(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
    () => 1,
    (map) => applied.push(map),
  );
  const pending = read.refresh();
  read.stop();
  finish({ config: {}, configVersion: 8, desksVersion: 8 });
  await pending;
  assert.equal(applied.length, 0);
  const invalid = new OfficeMapRead(
    async () => ({ error: "unavailable" }),
    () => 1,
    (map) => applied.push(map),
  );
  await invalid.refresh();
  assert.equal(applied.length, 0);
});

test("a newer realtime props patch wins over a delayed same-desk-version HTTP map", async () => {
  for (const desksVersion of [5, 6]) {
    let state = {
      config: { props: ["before"] },
      configVersion: 4,
      desksVersion: 5,
      revision: 10,
    };
    let finish!: (value: unknown) => void;
    const applied: unknown[] = [];
    const read = new OfficeMapRead(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
      () => state.desksVersion,
      (map) => applied.push(map.config),
      () => state,
    );
    const pending = read.refresh();
    state = {
      ...state,
      config: { props: ["new-realtime-prop"] },
      revision: 11,
    };
    finish({
      config: { props: ["older-http-prop"] },
      configVersion: 4,
      desksVersion,
    });
    await pending;
    assert.equal(applied.length, desksVersion > state.desksVersion ? 1 : 0);
  }
});
test("a healthy same-version HTTP refresh applies if realtime did not change during the request", async () => {
  const state = { revision: 10 },
    applied: unknown[] = [];
  const read = new OfficeMapRead(
    async () => ({
      config: { name: "fresh HTTP map" },
      configVersion: 4,
      desksVersion: 5,
    }),
    () => 5,
    (map) => applied.push(map.config),
    () => state,
  );
  await read.refresh();
  assert.deepEqual(applied, [{ name: "fresh HTTP map" }]);
});
