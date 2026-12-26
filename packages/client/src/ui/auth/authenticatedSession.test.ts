import assert from "node:assert/strict";
import test from "node:test";
import { acceptAuthenticatedUser, completeFreshSignIn, markGoogleSignIn, takeGoogleSignIn } from "./authenticatedSession";
import { SessionMediaAccess } from "../media/sessionMediaAccess";

test("a fresh account load restores access before the user is exposed without sending a sign-in hint", () => {
  const access = new SessionMediaAccess();
  access.set(false);
  const user = { username: "mia" };
  let shown = false;
  const prior = Object.getOwnPropertyDescriptor(globalThis, "window");
  let hints = 0;
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      localStorage: {
        setItem() {
          hints++;
        },
      },
    },
  });
  try {
    acceptAuthenticatedUser(
      user,
      (value) => {
        assert.equal(value, user);
        assert.equal(access.available, true);
        shown = true;
      },
      access,
    );
    assert.equal(shown, true);
    assert.equal(hints, 0);
  } finally {
    if (prior) Object.defineProperty(globalThis, "window", prior);
    else Reflect.deleteProperty(globalThis, "window");
  }
});
test("a new sign-in restores access, resets its old entry state and tells siblings before showing its user", () => {
  const access = new SessionMediaAccess();
  access.set(false);
  const order: string[] = [],
    user = { username: "mia" };
  completeFreshSignIn(
    user,
    {
      resetPositions: () => order.push("positions"),
      remember: () => order.push("remember"),
      clearNotice: () => order.push("notice"),
      showLoading: () => order.push("loading"),
      showUser: (value) => {
        assert.equal(access.available, true);
        assert.equal(value, user);
        order.push("user");
      },
    },
    access,
    () => {
      assert.equal(access.available, true);
      order.push("hint");
    },
  );
  assert.deepEqual(order, ["positions", "remember", "notice", "loading", "hint", "user"]);
});

test("the first verified account after a Google redirect wakes sibling tabs once, even if the page is reloaded", () => {
  const prior = Object.getOwnPropertyDescriptor(globalThis, "window");
  const values = new Map<string, string>();
  const sessionStorage = {
    setItem(key: string, value: string) {
      values.set(key, value);
    },
    getItem: (key: string) => values.get(key) ?? null,
    removeItem(key: string) {
      values.delete(key);
    },
  };
  let hints = 0;
  const page = {
    localStorage: {
      setItem() {
        hints++;
      },
    },
    sessionStorage,
  };
  Object.defineProperty(globalThis, "window", { configurable: true, value: page });
  try {
    const accept = () => acceptAuthenticatedUser("mia", () => {}, new SessionMediaAccess());
    markGoogleSignIn();
    accept();
    accept();
    assert.equal(hints, 1);
    assert.equal(values.size, 0);
    markGoogleSignIn();
    assert.equal(takeGoogleSignIn(), true); // the redirect returned without a signed-in user
    accept();
    assert.equal(hints, 1);
    Object.defineProperty(page, "sessionStorage", {
      get() {
        throw new Error("blocked");
      },
    });
    markGoogleSignIn();
    accept();
    assert.equal(hints, 1);
  } finally {
    if (prior) Object.defineProperty(globalThis, "window", prior);
    else Reflect.deleteProperty(globalThis, "window");
  }
});
