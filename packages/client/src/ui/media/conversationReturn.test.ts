import assert from "node:assert/strict";
import test from "node:test";
import type { ConversationSnapshot } from "@gammyverse/shared";
import { LostConversation } from "./conversationReturn";

type Talk = ConversationSnapshot & { conversation: object };
const talk = (people: string[], run = "run-1", id = "talk-1") => ({ officeId: "office", roomIncarnationId: run, conversation: { id, kind: "proximity", generation: 1, mediaTarget: { id: "group" }, members: people.map(username => ({ username })) } }) as unknown as Talk;
const alone = { officeId: "office", roomIncarnationId: "run-1", conversation: null } as unknown as ConversationSnapshot;
const lost = () => new LostConversation(talk(["ann", "ben", "cleo"]), "ann", true, 0);

test("who was back among the people and has left them again is no longer waiting for the rest", () => {
  const conversation = lost(), here = new Set(["ann", "ben"]);
  assert.equal(conversation.judge(alone, here, false, 1_000), "waiting", "not placed yet");
  assert.equal(conversation.judge(talk(["ann", "ben"], "run-1", "talk-2"), here, false, 2_000), "waiting");
  assert.equal(conversation.judge(alone, here, false, 2_300), "different");
});

test("the server's own word that the conversation goes on counts only from the same run of the office", () => {
  const joinedByDora = ["ann", "ben", "cleo", "dora"], here = new Set(joinedByDora);
  assert.equal(lost().judge(talk(joinedByDora), here, true, 1_000), "same");
  assert.equal(lost().judge(talk(joinedByDora, "run-2"), here, true, 1_000), "different", "a restarted office may use the same name for other people");
  assert.equal(lost().judge(talk(joinedByDora), here, false, 1_000), "different", "voice was off meanwhile");
});
