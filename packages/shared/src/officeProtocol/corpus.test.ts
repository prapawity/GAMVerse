import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { officeProtocolCorpus, PROTOCOL_FILE } from "../../tools/officeProtocolCorpus.js";

test("Rust office protocol frames and decoded meanings are current", () => {
  assert.equal(readFileSync(PROTOCOL_FILE, "utf8"), officeProtocolCorpus(), "Run pnpm --filter @gammyverse/shared protocol:corpus");
});
