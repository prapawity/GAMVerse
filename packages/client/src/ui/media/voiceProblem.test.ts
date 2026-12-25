import assert from "node:assert/strict";
import test from "node:test";
import { VoiceTries } from "./voiceProblem";

test("a voice server that answers while no sound gets through means that the network blocks voice, from the first try", () => {
  const tries = new VoiceTries(); tries.reached("ticket"); tries.reached("server"); tries.reached("path");
  assert.equal(tries.failed(true), "blocked");
});
test("no answer of the voice server is named as such, everything before it is the line", () => {
  const tries = new VoiceTries(); tries.reached("ticket"); assert.equal(tries.failed(false), "line");
  tries.reached("ticket"); tries.reached("server"); assert.equal(tries.failed(false), "noAnswer");
  tries.reached("path"); assert.equal(tries.failed(false), "line", "another reason than the missing way");
});
test("where voice has worked before, one failure proves nothing", () => {
  const tries = new VoiceTries(); tries.reached("joined"); assert.equal(tries.failed(false), "line");
  tries.reached("path"); assert.equal(tries.failed(true), "line"); tries.reached("path"); assert.equal(tries.failed(true), "blocked");
  tries.reached("joined"); tries.failed(false); tries.reached("path"); assert.equal(tries.failed(true), "line", "it worked again in between");
});
