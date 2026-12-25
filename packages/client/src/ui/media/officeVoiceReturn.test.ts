import assert from "node:assert/strict";
import test from "node:test";
import { CONNECTION_GRACE_MS, SERVER_RESTART_CLOSE_CODE, SESSION_REPLACED_CLOSE_CODE } from "@gammyverse/shared";
import { PLACE_AGAIN_LIMIT_MS, SAME_PEOPLE_RETURN_MS } from "./conversationReturn";
import { testOffice } from "./voiceTestOffice";

const DROPPED_CLOSE_CODE = 1006;
const again = { id: "talk-2", run: "run-2" };
/** Ann, Ben and Cleo talk. The office is away for longer than the hold. Ann is back with these people. */
async function backAfterLoss(people: string[]) {
  const f = testOffice(); await f.talk(); assert.equal(f.microphoneOn(), true);
  f.dropLine(); f.endLine(DROPPED_CLOSE_CODE); await f.pass(CONNECTION_GRACE_MS + 1_000);
  f.enterAgain(people.length ? people : ["ann"]); f.says(people, again); await f.pass(1_000);
  assert.deepEqual([f.state().muted, f.shownWord()], [true, "waiting"]);
  return f;
}

for (const [name, wait] of [["never comes back", async (f: Awaited<ReturnType<typeof backAfterLoss>>) => f.pass(SAME_PEOPLE_RETURN_MS)], ["comes back and sits elsewhere", async (f: Awaited<ReturnType<typeof backAfterLoss>>) => { f.facts.here = ["ann", "ben", "cleo"]; await f.pass(PLACE_AGAIN_LIMIT_MS + 1_000); }]] as const)
  test(`when the third one ${name}, the talk that goes on is not cut a second time, and a camera switched on there stays on`, async () => {
    const f = await backAfterLoss(["ann", "ben"]); const room = f.room(), rooms = f.rooms.length;
    await f.session.control(voiceRoom => voiceRoom.localParticipant.setCameraEnabled(true), "camera");
    await wait(f);
    assert.deepEqual([room.left, f.rooms.length, room.localParticipant.isCameraEnabled, f.stopped, f.state().connected], [false, rooms, true, [], true]);
    assert.deepEqual([f.microphoneOn(), f.shownWord()], [false, "off"]);
  });

test("a camera from before the loss never reaches another conversation, neither after a short loss nor after a long one", async () => {
  for (const [lostForMs, kept] of [[2_000, "live"], [CONNECTION_GRACE_MS + 1_000, "ended"]] as const) {
    const f = testOffice(); await f.talk(); await f.session.control(room => room.localParticipant.setCameraEnabled(true), "camera"); const [camera] = f.room().published.slice(-1);
    f.dropLine(); await f.pass(lostForMs); assert.equal(camera!.mediaStreamTrack.readyState, kept, "it goes on only as long as the hold");
    f.sameLineAgain(); f.says(["ann", "stranger"], again); await f.pass(1_000);
    assert.deepEqual([f.room().published, camera!.mediaStreamTrack.readyState, f.shownWord()], [[], "ended", "off"]);
  }
});

test("the same people together again: the microphone is really sent again, in a room that is joined already and in one that is not", async () => {
  const joined = await backAfterLoss(["ann", "ben"]); const room = joined.room();
  joined.facts.here = ["ann", "ben", "cleo"]; joined.says(["ann", "ben", "cleo"], again); await joined.pass(500);
  assert.equal(joined.room(), room, "the talk is not interrupted for it"); assert.deepEqual([joined.microphoneOn(), joined.state().muted, joined.shownWord()], [true, false, null]);
  const alone = await backAfterLoss([]); alone.facts.here = ["ann", "ben", "cleo"]; alone.says(["ann", "ben", "cleo"], again); await alone.pass(500);
  assert.deepEqual([alone.microphoneOn(), alone.state().muted, alone.shownWord()], [true, false, null]);
});

test("a press on off while the microphone is coming back wins", async () => {
  for (const people of [["ann", "ben"], []]) {
    const f = await backAfterLoss(people); f.facts.here = ["ann", "ben", "cleo"]; f.says(["ann", "ben", "cleo"], again); void f.session.setMuted(true); await f.pass(5_000);
    assert.deepEqual([f.microphoneOn(), f.state().muted], [false, true]);
  }
});

test("after a planned restart the same microphone and camera go on under the new name of the conversation", async () => {
  const f = testOffice(); await f.talk(); await f.session.control(room => room.localParticipant.setCameraEnabled(true), "camera"); const [before] = f.rooms, tracks = [...before!.published];
  f.endLine(SERVER_RESTART_CLOSE_CODE); await f.pass(5_000); assert.equal(before!.left, false, "the talk goes on meanwhile");
  f.enterAgain(["ann", "ben", "cleo"]); f.says(["ann", "ben", "cleo"], again); await f.pass(500);
  assert.equal(f.rooms.length, 2); assert.deepEqual(f.room().published, tracks); assert.ok(tracks.every(track => track.mediaStreamTrack.readyState === "live")); assert.deepEqual([f.stopped, f.state().muted], [[], false]);
});

test("voice that was refused during the loss is back when the office says that I still belong here", async () => {
  const f = testOffice(); await f.talk(); f.dropLine(); f.refuse(true); f.room().emit("disconnected"); await f.pass(3_000); assert.deepEqual([f.state().connected, f.state().busy], [false, false], "a refusal is final for this place");
  f.refuse(false); f.sameLineAgain(); f.says(["ann", "ben", "cleo"]); await f.pass(500);
  assert.equal(f.state().connected, true);
});

test("opened in another tab, the page forgets the microphone that was waiting: it stays off when the person comes back to this tab", async () => {
  const f = await backAfterLoss(["ann", "ben"]); f.endLine(SESSION_REPLACED_CLOSE_CODE, false); await f.pass(10_000);
  f.enterAgain(["ann", "ben", "cleo"]); f.says(["ann", "ben", "cleo"], { id: "talk-3", run: "run-2" }); await f.pass(1_000);
  assert.equal(f.state().connected, true); assert.deepEqual([f.microphoneOn(), f.state().muted], [false, true]);
});

test("leave it off: the microphone no longer waits for the others", async () => {
  const f = await backAfterLoss(["ann", "ben"]); const room = f.room(); f.intent.dismiss(); assert.equal(f.shownWord(), null); assert.equal(room.left, false);
  f.facts.here = ["ann", "ben", "cleo"]; f.says(["ann", "ben", "cleo"], again); await f.pass(1_000); assert.deepEqual([f.microphoneOn(), f.state().muted, f.shownWord()], [false, true, null]);
});
