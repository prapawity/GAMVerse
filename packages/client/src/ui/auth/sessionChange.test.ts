import assert from "node:assert/strict";
import test from "node:test";
import {
  notifySessionChange,
  SESSION_CHANGE_STORAGE_KEY,
  watchSessionChanges,
} from "./sessionChange";
import { createSessionWatch } from "./sessionWatch";

test("same-origin logout hints trigger authoritative verification rather than trusting the event", async () => {
  const page = new EventTarget(),
    changes: boolean[] = [];
  let valid = true,
    checks = 0;
  const watch = createSessionWatch({
    endpoint: "",
    username: "mia",
    onChange: (ended) => changes.push(ended),
    fetcher: (async () => {
      checks++;
      return valid
        ? Response.json({ user: { username: "mia" } })
        : Response.json({}, { status: 401 });
    }) as typeof fetch,
  });
  const pending: Promise<void>[] = [];
  const stop = watchSessionChanges(
    () => {
      pending.push(watch.changed());
    },
    page as unknown as Pick<Window, "addEventListener" | "removeEventListener">,
  );
  const hint = () =>
    page.dispatchEvent(
      Object.assign(new Event("storage"), { key: SESSION_CHANGE_STORAGE_KEY }),
    );
  hint();
  await Promise.all(pending);
  assert.equal(checks, 1);
  assert.deepEqual(changes, []);
  valid = false;
  hint();
  await Promise.all(pending);
  assert.deepEqual(changes, [true]);
  stop();
  hint();
  await Promise.all(pending);
  assert.equal(checks, 2);
  watch.stop();
});
test("storage notification carries no credentials and blocked storage does not fail logout", () => {
  const written: string[][] = [];
  notifySessionChange({
    setItem: (key, value) => {
      written.push([key, value]);
    },
  });
  assert.equal(written[0]?.[0], SESSION_CHANGE_STORAGE_KEY);
  assert.match(written[0]![1]!, /^\d+:/);
  assert.doesNotThrow(() =>
    notifySessionChange({
      setItem: () => {
        throw new DOMException("blocked");
      },
    }),
  );
});

test("a blocked localStorage getter cannot turn successful logout into a failure", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: Object.defineProperty({}, "localStorage", {
      get() {
        throw new DOMException("blocked");
      },
    }),
  });
  try {
    assert.doesNotThrow(() => notifySessionChange());
  } finally {
    if (original) Object.defineProperty(globalThis, "window", original);
    else Reflect.deleteProperty(globalThis, "window");
  }
});
