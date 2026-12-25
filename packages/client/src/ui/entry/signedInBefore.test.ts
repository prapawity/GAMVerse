import assert from "node:assert/strict";
import test from "node:test";
import { noticeAtSignIn, noticeWithoutAccount, rememberSignedIn } from "./signedInBefore";

test("a reload after the sign-in ended elsewhere says so; somebody new or signed out by hand reads nothing", () => {
  const kept = new Map<string, string>();
  const store = () => ({ getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => { kept.set(key, value); }, removeItem: (key: string) => { kept.delete(key); } });
  assert.equal(noticeWithoutAccount(false, store), null);
  rememberSignedIn(true, store);
  assert.deepEqual(noticeWithoutAccount(false, store), { kind: "signedOut" });
  assert.deepEqual(noticeWithoutAccount(true, store), { kind: "paused" });
  rememberSignedIn(false, store);
  assert.equal(noticeWithoutAccount(false, store), null);
});

test("a browser without a store still opens", () => {
  const broken = () => { throw new Error("SecurityError"); };
  rememberSignedIn(true, broken);
  assert.equal(noticeWithoutAccount(false, broken), null);
});

test("a pause is told instead of everything else, other reasons keep what was there first", () => {
  const store = () => ({ getItem: () => "1", setItem() {}, removeItem() {} });
  assert.deepEqual(noticeAtSignIn({ kind: "unknownAddress" }, true, store), { kind: "paused" });
  assert.deepEqual(noticeAtSignIn(null, true, store), { kind: "paused" });
  assert.deepEqual(noticeAtSignIn({ kind: "unknownAddress" }, false, store), { kind: "unknownAddress" });
  assert.deepEqual(noticeAtSignIn(null, false, store), { kind: "signedOut" });
});
