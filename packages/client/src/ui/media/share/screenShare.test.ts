import assert from "node:assert/strict";
import test from "node:test";
import type { ConversationKind, ConversationListeningMode, ConversationSnapshot } from "@gammyverse/shared";
import { SHARE_ALIVE_NOTE_MS, SHARE_PAUSE_LIMIT_MS, SHARE_PUBLISH_RETRY_MS, ScreenShare, type ShareRoom } from "./screenShare";
import { isCapturing, type ShareView } from "./shareView";

const flush = async () => { for (let turn = 0; turn < 20; turn++) await Promise.resolve(); };
const talk = (id: string, people: string[], kind: ConversationKind = "proximity") => ({ officeId: "office", roomIncarnationId: "run", revision: 1, conversation: { id, kind, mediaTarget: { id: "place", generation: 0 }, members: ["me", ...people].map(username => ({ id: username, username, displayName: username.toUpperCase(), sessionId: username, characterId: "c", mediaIdentity: username })) } }) as ConversationSnapshot;
const alone = { officeId: "office", roomIncarnationId: "run", revision: 1, conversation: null } as ConversationSnapshot;

class Media extends EventTarget { readyState = "live"; label = "window:1:0"; getSettings() { return { displaySurface: "window" }; } }
function screen() {
  const media = new Media(); let stops = 0;
  return { media, stops: () => stops, track: { kind: "video", mediaStreamTrack: media, stop() { stops++; media.readyState = "ended"; } } as never };
}
function presenter() {
  let nowMs = 0, refuse = false, listChanges = 0; const timers: { run(): void; atMs: number }[] = [], views: ShareView[] = [], errors: string[] = [], log: string[] = [];
  const screens: ReturnType<typeof screen>[] = [];
  const room = (name: string) => {
    const publications = new Map<string, { track: unknown; isMuted: boolean }>();
    return { name, publications, localParticipant: { videoTrackPublications: publications, publishTrack: async (track: unknown) => { publications.set("screen", { track, isMuted: false }); }, unpublishTrack: async () => { publications.clear(); log.push(`out of ${name}`); } } };
  };
  type Room = ReturnType<typeof room>;
  let choose = async (): Promise<readonly never[]> => { const next = screen(); screens.push(next); return [next.track]; };
  const share = new ScreenShare({
    capture: () => choose(), publish: async (to, track) => { if (refuse) throw new Error("refused"); log.push(`shown in ${(to as unknown as Room).name}`); await to.localParticipant.publishTrack(track); },
    unpublish: to => (to as unknown as Room).localParticipant.unpublishTrack(),
    show: view => views.push(view), audienceChanged: () => { listChanges++; }, failed: error => errors.push(error.message),
    schedule: (run, delayMs) => { const timer = { run, atMs: nowMs + delayMs }; timers.push(timer); return () => { const at = timers.indexOf(timer); if (at >= 0) timers.splice(at, 1); }; }, nowMs: () => nowMs,
  });
  let current: ConversationSnapshot | null = null;
  const says = (snapshot: ConversationSnapshot | null, more: { mode?: ConversationListeningMode; voiceOff?: boolean } = {}) => { current = snapshot; share.know({ snapshot, mode: more.mode ?? (snapshot?.conversation ? "join" : "off"), voiceOff: more.voiceOff ?? false, me: "me" }); };
  const enter = async (name: string, conversationId: string) => { const next = room(name); share.roomChanged(next as unknown as ShareRoom, { conversationId }); share.lineChanged(true); await flush(); return next; };
  const lost = () => { share.lineChanged(false); share.roomChanged(null, null); };
  const pass = async (ms: number) => { const endMs = nowMs + ms; for (;;) { const next = timers.filter(timer => timer.atMs <= endMs).sort((a, b) => a.atMs - b.atMs)[0]; if (!next) break; nowMs = Math.max(nowMs, next.atMs); timers.splice(timers.indexOf(next), 1); next.run(); await flush(); } nowMs = endMs; };
  return { share, views, errors, log, screens, says, enter, lost, pass, now: () => current, sleep: (ms: number) => { nowMs += ms; }, refuse: (on: boolean) => { refuse = on; }, listChanges: () => listChanges, chooseWith: (next: typeof choose) => { choose = next; }, live: () => screens.at(-1)!.media.readyState === "live", state: () => share.view.state };
}
async function sharing(people = ["ann"], kind: ConversationKind = "proximity") {
  const f = presenter(); f.says(talk("talk-1", people, kind)); await f.enter("room 1", "talk-1"); await f.share.start(); await flush();
  assert.equal(f.state(), "on"); return f;
}

test("the screen goes on by itself for the same people after an outage of 40 s and after a restart with a new conversation", async () => {
  const f = await sharing(); f.lost(); f.says(null); assert.deepEqual(f.share.view, { state: "paused", why: "line", surface: { kind: "window", name: null } });
  await f.pass(40_000); assert.equal(f.live(), true);
  f.says(talk("talk-2", ["ann"])); assert.equal(f.state(), "paused", "the voice room is not there yet"); await f.enter("room 2", "talk-2");
  assert.equal(f.state(), "on"); assert.deepEqual(f.log, ["shown in room 1", "shown in room 2"]); assert.equal(f.screens.length, 1, "nobody has to choose the window again");
});

test("being alone for a moment only pauses it", async () => {
  const f = await sharing(); f.lost(); f.says(alone); assert.deepEqual(f.share.view, { state: "paused", why: "alone", surface: { kind: "window", name: null } });
  await f.pass(15_000); f.says(talk("talk-2", ["ann"])); await f.enter("room 2", "talk-2"); assert.equal(f.state(), "on");
});

test("one person who was not there before is enough: nothing is shown until the presenter says so", async () => {
  for (const kind of ["proximity", "meeting"] as const) {
    const f = await sharing(); f.lost(); f.says(alone); f.says(talk("talk-2", ["ann", "bob"], kind)); await f.enter("room 2", "talk-2"); await f.pass(5_000);
    assert.deepEqual([f.state(), (f.share.view as { people?: unknown }).people, f.log], ["asking", [{ username: "bob", name: "BOB" }], ["shown in room 1"]]);
    f.share.showToAll(); await flush(); assert.deepEqual([f.state(), f.log.at(-1)], ["on", "shown in room 2"]);
  }
});

test("the question goes away with the stranger", async () => {
  const f = await sharing(); f.lost(); f.says(talk("talk-2", ["bob"])); await f.enter("room 2", "talk-2"); assert.equal(f.state(), "asking");
  f.lost(); f.says(talk("talk-3", ["ann"])); await f.enter("room 3", "talk-3"); assert.deepEqual([f.state(), f.log.at(-1)], ["on", "shown in room 3"]);
});

test("after 2 minutes a paused screen is let go, whether nobody came or nobody answered, and the person is told", async () => {
  for (const next of [null, alone, talk("talk-2", ["bob"])]) {
    const f = await sharing(); f.lost(); f.says(next); await f.pass(SHARE_PAUSE_LIMIT_MS - 1_000); assert.equal(f.live(), true); await f.pass(1_000);
    assert.deepEqual([f.state(), f.live()], ["ended", false]); f.share.dismiss(); assert.equal(f.state(), "off");
  }
});

test("after a sleep of an hour the screen does not go on by itself, after 40 s it does", async () => {
  const long = await sharing(); await long.pass(SHARE_ALIVE_NOTE_MS * 3); long.sleep(3_600_000); long.lost(); assert.deepEqual([long.state(), long.live()], ["ended", false]);
  const timer = await sharing(); timer.sleep(3_600_000); await timer.pass(0); assert.equal(timer.state(), "ended", "also when the timer runs before the line is found dead");
  const short = await sharing(); short.sleep(40_000); short.lost(); short.says(talk("talk-1", ["ann"])); await short.enter("room 2", "talk-1"); assert.equal(short.state(), "on");
});

test("somebody who walks up in the open does not see the screen, the others go on seeing it", async () => {
  const f = await sharing(); assert.equal(f.share.maySee("bob"), false, "already before the office has said who came");
  f.says(talk("talk-1", ["ann", "bob"])); assert.deepEqual([f.state(), (f.share.view as { unseenBy?: unknown }).unseenBy], ["on", [{ username: "bob", name: "BOB" }]]);
  assert.deepEqual([f.share.maySee("ann"), f.share.maySee("bob"), f.share.maySee(undefined)], [true, false, false]);
  const before = f.listChanges(); f.share.showToAll(); assert.equal(f.share.maySee("bob"), true); assert.ok(f.listChanges() > before, "the voice server is told");
  assert.deepEqual(f.log, ["shown in room 1"], "nothing is interrupted");
});

test("whoever enters a room while the screen is shown there does not see it either, until the presenter says so", async () => {
  const f = await sharing(["ann"], "meeting"); f.says(talk("talk-1", ["ann", "bob"], "meeting")); assert.deepEqual([f.state(), (f.share.view as { unseenBy?: unknown }).unseenBy, f.share.maySee("ann"), f.share.maySee("bob")], ["on", [{ username: "bob", name: "BOB" }], true, false]);
  f.share.showToAll(); assert.deepEqual([(f.share.view as { unseenBy?: unknown[] }).unseenBy, f.share.maySee("bob")], [[], true]);
  f.lost(); f.says(talk("talk-1", ["bob"], "meeting")); await f.enter("room 2", "talk-1"); assert.equal(f.state(), "on", "bob was let in before");
});

test("the viewers leave while the window is being chosen: whoever comes next is asked about, and sees nothing before", async () => {
  const f = presenter(); f.says(talk("talk-1", ["ann"])); await f.enter("room 1", "talk-1"); let give!: (tracks: readonly never[]) => void; f.chooseWith(() => new Promise(resolve => { give = resolve; }));
  const chosen = f.share.start(); f.lost(); f.says(alone); await f.pass(25_000); give([screen().track]); await chosen; assert.deepEqual([f.state(), (f.share.view as { why?: string }).why], ["paused", "alone"]);
  await f.pass(20_000); f.says(talk("talk-2", ["eve"])); await f.enter("room 2", "talk-2"); await f.pass(5_000);
  assert.deepEqual([f.state(), (f.share.view as { people?: unknown }).people, f.log, f.share.maySee("eve")], ["asking", [{ username: "eve", name: "EVE" }], [], false]);
  f.share.showToAll(); await flush(); assert.deepEqual([f.state(), f.log, f.share.maySee("eve")], ["on", ["shown in room 2"], true]);
});

test("somebody comes while the window is being chosen: the same question, also when the first viewer is still there", async () => {
  for (const people of [["ann", "eve"], ["eve"]]) {
    const f = presenter(); f.says(talk("talk-1", ["ann"], "meeting")); await f.enter("room 1", "talk-1"); let give!: (tracks: readonly never[]) => void; f.chooseWith(() => new Promise(resolve => { give = resolve; }));
    const chosen = f.share.start(); f.says(talk("talk-1", people, "meeting")); give([screen().track]); await chosen; await flush();
    assert.deepEqual([f.state(), (f.share.view as { people?: { username: string }[] }).people?.map(person => person.username), f.log], ["asking", ["eve"], []]);
  }
});

test("the line goes before the screen was ever shown: only the people of that moment get it without a question", async () => {
  for (const [who, state, log] of [["ann", "on", ["shown in room 2"]], ["bob", "asking", []]] as const) {
    const f = presenter(); f.says(talk("talk-1", ["ann"])); await f.enter("room 1", "talk-1"); f.share.lineChanged(false); await f.share.start(); f.lost(); f.says(null);
    await f.pass(40_000); f.says(talk("talk-2", [who])); await f.enter("room 2", "talk-2"); assert.deepEqual([f.state(), f.log], [state, log]);
  }
});

test("Share pressed while nobody is there: nobody has been chosen, so the first one is asked about", async () => {
  const f = presenter(); f.says(talk("talk-1", [], "meeting")); await f.enter("room", "talk-1"); await f.share.start(); await flush(); assert.deepEqual([f.state(), f.log], ["paused", []]);
  f.says(talk("talk-1", ["eve"], "meeting")); await flush(); assert.deepEqual([f.state(), f.log], ["asking", []]);
});

test("the last viewer leaves a meeting room: the screen is paused, a stranger is asked about, the same viewer sees it again at once", async () => {
  const left = async () => { const f = await sharing(["ann"], "meeting"); f.says(talk("talk-1", [], "meeting")); assert.deepEqual([f.state(), (f.share.view as { why?: string }).why], ["paused", "alone"]); await f.pass(25_000); return f; };
  const stranger = await left(); stranger.says(talk("talk-1", ["eve"], "meeting")); assert.deepEqual([stranger.state(), stranger.share.maySee("eve")], ["asking", false]); stranger.share.showToAll(); assert.deepEqual([stranger.state(), stranger.share.maySee("eve")], ["on", true]);
  const same = await left(); same.says(talk("talk-1", ["ann"], "meeting")); assert.deepEqual([same.state(), same.log], ["on", ["shown in room 1"]]);
  await same.pass(SHARE_PAUSE_LIMIT_MS); assert.equal(same.state(), "on"); same.says(talk("talk-1", [], "meeting")); assert.equal(same.state(), "paused", "the time alone of before counts no more");
  const swapped = await sharing(["ann"], "meeting"); swapped.says(talk("talk-1", ["eve"], "meeting")); assert.equal(swapped.state(), "asking", "also when one goes as the other comes");
});

test("alone in a meeting room the screen ends after 2 minutes, and a short loss of the line in between does not begin the time again", async () => {
  const f = await sharing(["ann"], "meeting"); f.says(talk("talk-1", [], "meeting")); await f.pass(60_000); f.says(null); assert.equal(f.state(), "paused"); await f.pass(30_000); f.lost(); f.says(talk("talk-1", [], "meeting")); await f.enter("room 2", "talk-1");
  await f.pass(29_000); assert.equal(f.live(), true); await f.pass(1_000); assert.deepEqual([f.state(), f.live()], ["ended", false]);
});

test("people are there, but the presenter does not take part: the reason is not that nobody is there", async () => {
  for (const mode of ["listen", "off"] as const) { const f = await sharing(); f.lost(); f.says(talk("talk-2", ["ann", "bob"]), { mode }); assert.deepEqual([f.state(), (f.share.view as { why?: string }).why], ["paused", "outside"]); }
});

test("stop works at every moment and lets go of the screen at once", async () => {
  const on = await sharing(); on.share.stop(); assert.deepEqual([on.state(), on.live(), on.log.at(-1)], ["off", false, "out of room 1"]);
  const dead = await sharing(); dead.lost(); dead.says(null); dead.share.stop(); assert.deepEqual([dead.state(), dead.live()], ["off", false]);
  dead.says(talk("talk-2", ["ann"])); await dead.enter("room 2", "talk-2"); assert.equal(dead.log.length, 1, "it does not come back");
  const asking = await sharing(); asking.lost(); asking.says(talk("talk-2", ["bob"])); asking.share.stop(); assert.equal(asking.live(), false);
});

test("the browser's own stop and a colleague's stop end it too; nothing is announced later", async () => {
  const own = await sharing(); own.screens[0]!.media.readyState = "ended"; own.screens[0]!.media.dispatchEvent(new Event("ended")); assert.equal(own.state(), "off"); own.lost(); own.says(alone); assert.equal(own.state(), "off");
  const f = presenter(); f.says(talk("talk-1", ["ann"])); const room = await f.enter("room", "talk-1"); await f.share.start(); await flush();
  room.publications.get("screen")!.isMuted = true; f.share.tracksChanged(room as unknown as ShareRoom); assert.deepEqual([f.state(), f.live()], ["off", false]);
});

test("a status without voice, and only listening from now on, end it", async () => {
  const busy = await sharing(); busy.says(alone, { voiceOff: true }); assert.equal(busy.live(), false);
  const listening = await sharing(); listening.says(listening.now(), { mode: "listen" }); assert.equal(listening.live(), false);
  const elsewhere = await sharing(); elsewhere.lost(); elsewhere.says(talk("talk-2", ["ann"]), { mode: "listen" }); await elsewhere.enter("room 2", "talk-2"); assert.deepEqual([elsewhere.live(), elsewhere.log.length], [true, 1], "in another conversation it waits");
});

test("while the office line is lost the old conversation goes on in its room, whatever the office says about the next one", async () => {
  const f = await sharing(); f.says(null); assert.equal(f.state(), "on"); f.says(talk("talk-2", ["bob"])); assert.deepEqual([f.state(), (f.share.view as { unseenBy?: unknown[] }).unseenBy], ["on", []]); assert.equal(f.share.maySee("bob"), false);
});

test("the page never says that somebody sees the screen while the line does not work", async () => { const f = await sharing(); f.share.lineChanged(false); assert.equal(f.state(), "paused"); assert.equal(isCapturing(f.share.view), true); f.share.lineChanged(true); assert.equal(f.state(), "on"); assert.equal(f.log.length, 1); });

test("a voice server that refuses the picture is asked again", async () => {
  const f = presenter(); f.says(talk("talk-1", ["ann"])); await f.enter("room", "talk-1"); f.refuse(true); await f.share.start(); await flush(); assert.equal(f.state(), "starting"); f.refuse(false); await f.pass(SHARE_PUBLISH_RETRY_MS); assert.equal(f.state(), "on");
});

test("a window chosen after the person has left is let go, and a choice that was cancelled is explained", async () => {
  const f = presenter(); f.says(talk("talk-1", ["ann"])); await f.enter("room", "talk-1"); let give!: (tracks: readonly never[]) => void; f.chooseWith(() => new Promise(resolve => { give = resolve; }));
  const late = screen(), choice = f.share.start(); f.share.stop(); give([late.track]); await choice; assert.deepEqual([late.stops(), f.state()], [1, "off"]);
  f.chooseWith(async () => { throw new DOMException("", "NotAllowedError"); }); await f.share.start(); assert.match(f.errors[0]!, /cancelled/);
});

test("alone in a meeting room after an outage nothing is shown to the empty room, and whoever comes is asked about", async () => {
  const f = await sharing(["ann"], "meeting"); f.lost(); f.says(talk("talk-1", [], "meeting")); await f.enter("room 2", "talk-1"); assert.deepEqual([f.share.view.state, (f.share.view as { why?: string }).why, f.log], ["paused", "alone", ["shown in room 1"]]);
  f.says(talk("talk-1", ["eve"], "meeting")); await flush(); assert.deepEqual([f.state(), f.log.length], ["asking", 1]);
});

/** A shared tab with its sound. `publish` of the presenter is replaced, so that each track can be held back or refused. */
async function withSound(publish: (kind: string) => Promise<void> = async () => {}) {
  const f = presenter(), sound = { stops: 0, kind: "audio", stop() { this.stops++; } }, picture = screen(), sent: string[] = [];
  f.says(talk("talk-1", ["ann"])); const room = await f.enter("room 1", "talk-1");
  room.localParticipant.publishTrack = async track => { const { kind } = track as { kind: string }; await publish(kind); sent.push(kind); };
  f.chooseWith(async () => [picture.track, sound as never]); await f.share.start(); await flush();
  return { ...f, sound, picture, sent };
}

test("a second share is for the people who are there then, not for those of the first one", async () => {
  const f = await sharing(["ann", "bob"]); f.share.stop(); f.says(talk("talk-1", ["ann"])); await f.share.start(); await flush();
  assert.deepEqual([f.state(), f.share.maySee("ann"), f.share.maySee("bob")], ["on", true, false]);
});

test("the sound of a shared tab goes out with the picture, and stop lets go of both", async () => {
  const f = await withSound(); assert.deepEqual([f.state(), f.sent], ["on", ["video", "audio"]]); f.share.stop(); assert.deepEqual([f.picture.stops(), f.sound.stops], [1, 1]);
});

test("only the sound is refused: the page says that the picture is seen, and the sound is tried again until the end", async () => {
  let refused = 0, refuse = true; const f = await withSound(async kind => { if (kind === "audio" && refuse) { refused++; throw new Error("refused"); } });
  assert.deepEqual([f.state(), f.sent], ["on", ["video"]]); await f.pass(SHARE_PUBLISH_RETRY_MS); assert.equal(refused, 2);
  refuse = false; await f.pass(SHARE_PUBLISH_RETRY_MS); assert.deepEqual(f.sent, ["video", "audio"]);
  refuse = true; const ended = await withSound(async kind => { if (kind === "audio") { refused++; throw new Error("refused"); } }), before = refused; ended.share.stop(); await ended.pass(SHARE_PUBLISH_RETRY_MS * 3); assert.equal(refused, before);
});

test("stop while the voice server does not answer: what goes out later is taken out again", async () => {
  let answer!: () => void; const f = await withSound(() => new Promise<void>(resolve => { answer = resolve; })); assert.equal(f.state(), "starting");
  f.share.stop(); await flush(); const before = f.log.filter(line => line === "out of room 1").length; answer(); await flush();
  assert.deepEqual([f.state(), f.sent, f.log.filter(line => line === "out of room 1").length], ["off", ["video"], before + 1]);
});

test("while the picture is on its way nothing publishes it a second time, and a second press opens no second window", async () => {
  let answer!: () => void; const f = await withSound(() => new Promise<void>(resolve => { answer = resolve; })); const { length } = f.log;
  f.says(f.now()); f.share.lineChanged(false); f.share.lineChanged(true); await flush(); assert.equal(f.log.length, length);
  let windows = 0; f.chooseWith(async () => { windows++; return []; }); await f.share.start(); assert.equal(windows, 0); answer(); await flush(); assert.equal(f.state(), "on");
});

test("the room is lost while the picture is on its way: a late answer does not count for the next room", async () => {
  let answer!: () => void; const f = await withSound(() => new Promise<void>(resolve => { answer = resolve; }));
  f.lost(); f.says(null); answer(); await flush(); assert.deepEqual([f.state(), f.picture.stops(), f.log], ["paused", 0, ["shown in room 1"]], "the sound does not follow into the lost room");
  f.says(talk("talk-2", ["ann"])); await f.enter("room 2", "talk-2"); assert.deepEqual([f.state(), f.log.at(-1)], ["on", "shown in room 2"]);
});

test("a late answer to a share that was stopped does not send the next one twice", async () => {
  const answers: (() => void)[] = []; const f = await withSound(() => new Promise<void>(resolve => { answers.push(resolve); }));
  f.share.stop(); f.chooseWith(async () => [screen().track]); await f.share.start(); await flush(); assert.equal(answers.length, 2);
  answers[0]!(); await flush(); f.says(f.now()); await flush(); assert.equal(answers.length, 2); answers[1]!(); await flush(); assert.equal(f.state(), "on");
});
