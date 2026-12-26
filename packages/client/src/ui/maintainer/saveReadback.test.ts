import assert from "node:assert/strict";
import test from "node:test";
import { PlainError, requestJson } from "../entry/plainRequest";
import { contactDraftAfterSave, saveReadback } from "./saveReadback";

test("a committed write with a lost response rereads once without repeating the mutation", async () => {
  let writes = 0,
    reads = 0,
    actual = "before";
  const result = await saveReadback(
    async () => {
      writes++;
      actual = "after";
      throw new PlainError("no reply", { kind: "away" });
    },
    async () => {
      reads++;
      return actual;
    },
  );
  assert.equal(result.status, "reread");
  assert.equal("value" in result && result.value, "after");
  assert.equal(writes, 1);
  assert.equal(reads, 1);
});
test("an error after the server commits a flag rereads it even when the error includes a reason", async () => {
  let writes = 0, reads = 0;
  const result = await saveReadback(
    () => requestJson<boolean>("/flag", {
      method: "PATCH",
      failure: "Could not save",
      fetcher: async () => {
        writes++;
        return Response.json({ error: "Could not update platform feature." }, { status: 503 });
      },
    }),
    async () => { reads++; return false; },
  );
  assert.equal(result.status, "reread");
  assert.equal("value" in result && result.value, false);
  assert.deepEqual([writes, reads], [1, 1]);
});
test("an unreachable reread keeps the write outcome unknown", async () => {
  const lost = new PlainError("offline", { kind: "offline" });
  assert.deepEqual(
    await saveReadback(
      async () => {
        throw lost;
      },
      async () => {
        throw lost;
      },
    ),
    { status: "unknown", error: lost },
  );
});
test("an actionable refusal or ended session is preserved without a misleading reread", async () => {
  for (const kind of ["refused", "signedOut"] as const) {
    const error = new PlainError("sign in again", { kind });
    assert.deepEqual(
      await saveReadback(
        async () => {
          throw error;
        },
        async () => {
          assert.fail("must not reread a refusal");
        },
      ),
      { status: "refused", error },
    );
  }
});
test("a successful save needs no extra request", async () => {
  assert.deepEqual(
    await saveReadback(
      async () => "saved",
      async () => {
        assert.fail("extra request");
      },
    ),
    { status: "saved", value: "saved" },
  );
});
test("contact drafts survive uncertain responses and edits made during a save", () => {
  assert.equal(
    contactDraftAfterSave(
      "second draft",
      "first draft",
      "first draft",
      "saved",
    ),
    "second draft",
  );
  assert.equal(
    contactDraftAfterSave("my draft", "my draft", "other saved text", "reread"),
    "my draft",
  );
  assert.equal(
    contactDraftAfterSave("same", "same", "normalised", "saved"),
    "normalised",
  );
});

test("an ended session discovered by rereading remains an actionable unknown outcome", async () => {
  const ended = new PlainError("Sign in again.", { kind: "signedOut" });
  const result = await saveReadback(
    async () => {
      throw new PlainError("reply lost", { kind: "away" });
    },
    async () => {
      throw ended;
    },
  );
  assert.deepEqual(result, { status: "unknown", error: ended });
});
