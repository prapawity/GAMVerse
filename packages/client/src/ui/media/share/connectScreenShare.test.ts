import { SessionMediaAccess } from "../sessionMediaAccess";
import assert from "node:assert/strict";
import test from "node:test";
import type { ConversationSnapshot } from "@gammyverse/shared";
import { VoiceAudience } from "../voiceAudience";
import { connectScreenShare } from "./connectScreenShare";
import { SCREEN_RATE_CHECK_MS } from "./shareRate";
import type { ShareView } from "./shareView";

const flush = async () => { for (let turn = 0; turn < 20; turn++) await Promise.resolve(); };
const PLACE = { kind: "proximity", id: "place", conversationId: "talk" } as const;
const talk = (...people: string[]) => ({ officeId: "office", roomIncarnationId: "run", revision: 1, conversation: { id: "talk", kind: "proximity", mediaTarget: { id: "place", generation: 0 }, members: ["me", ...people].map(username => ({ id: username, username, displayName: username, sessionId: username, characterId: "c", mediaIdentity: `${username}-media` })) } }) as unknown as ConversationSnapshot;

/** The real list of receivers and the real owner of the screen; only the browser and the media server are stand-ins. */
async function office(...people: string[]) {
  const access = new SessionMediaAccess();
  let captureWait: Promise<void> | null = null;
  const media = Object.assign(new EventTarget(), { readyState: "live", label: "", getSettings: () => ({ width: 1280, height: 720 }) }), log: string[] = [], failures: string[] = [], timers: { run(): void; delayMs: number }[] = [];
  const sender = { stop() { log.push("channel closed"); } }, track = { kind: "video", source: "screen_share", mediaStreamTrack: media, sender, stop() { media.readyState = "ended"; log.push("capture ended"); } };
  const published = new Map<string, object>([["voice", { trackSid: "TR_voice", kind: "audio", source: "microphone" }]]); let lists: { participantIdentity: string; allowAll: boolean; allowedTrackSids?: string[] }[][] = [];
  const localParticipant = {
    trackPublications: published, videoTrackPublications: new Map<string, object>(),
    publishTrack: async (_track: object, options: { screenShareEncoding?: { maxBitrate: number } }) => { log.push(`published ${options.screenShareEncoding!.maxBitrate}`); published.set("screen", { trackSid: "TR_screen", kind: "video", source: "screen_share" }); },
    unpublishTrack: async () => { log.push("taken out"); published.delete("screen"); },
    setTrackSubscriptionPermissions: (_all: boolean, list: (typeof lists)[number]) => { lists.push(list); },
  };
  const room = { state: "connected", on() {}, localParticipant, engine: { pcManager: { publisher: { getTransceivers: () => [{ sender, stop: () => sender.stop() }] } } } } as never;
  const audience = new VoiceAudience(() => new Set(["ann", "eve"]), () => "me"), views: ShareView[] = []; let refuse = false;
  const link = connectScreenShare({ audience, sessionAccess: access, failed: message => failures.push(message), show: view => views.push(view), capture: async () => { if (captureWait) await captureWait; if (refuse) throw new DOMException("", "NotAllowedError"); return [track as never]; },
    schedule: (run, delayMs) => { const timer = { run, delayMs }; timers.push(timer); return () => { if (timers.includes(timer)) timers.splice(timers.indexOf(timer), 1); }; } });
  const says = (snapshot: ConversationSnapshot) => { audience.know(snapshot.conversation as never); link.share.know({ snapshot, mode: "join", voiceOff: false, me: "me" }); };
  link.enter("office me"); says(talk(...people)); audience.enter(room, PLACE); link.share.roomChanged(room, PLACE); link.share.lineChanged(true); says(talk(...people));
  /** What the media server was told last. */
  const gets = (person: string) => { const entry = lists.at(-1)!.find(one => one.participantIdentity === `${person}-media`); return entry ? entry.allowAll || entry.allowedTrackSids!.includes("TR_screen") : false; };
  return { access, waitForCapture: (wait:Promise<void>) => {captureWait=wait;}, audience, link, says, gets, log, failures, views, timers, room, track, lists: () => lists.length, live: () => media.readyState === "live", refuse: () => { refuse = true; } };
}
const sharing = async (...people: string[]) => { const f = await office(...people); f.link.act("again"); await flush(); assert.equal(f.link.share.view.state, "on"); return f; };

test("the voice server gives the screen to those for whom Share was pressed, and to a newcomer only after the presenter's word", async () => {
  const f = await sharing("ann"); assert.equal(f.gets("ann"), true); f.says(talk("ann", "eve")); assert.deepEqual([f.gets("ann"), f.gets("eve")], [true, false]);
  const before = f.lists(); f.link.act("show"); assert.equal(f.lists(), before + 1, "it is told at once, without anything else happening"); assert.equal(f.gets("eve"), true);
});

test("whoever came while the window was being chosen is off the list before any picture goes out", async () => {
  const f = await office("ann"); f.link.act("again"); f.says(talk("ann", "eve")); assert.equal(f.gets("eve"), true, "there is no screen yet that could be kept from anybody"); await flush();
  assert.deepEqual([f.link.share.view.state, f.gets("eve"), f.log], ["asking", false, []]);
});

test("another office, another person, leaving for good and closing the page end the capture", async () => {
  for (const next of ["other office", null]) { const f = await sharing("ann"); f.link.enter("office me"); assert.equal(f.live(), true, "the same place"); f.link.enter(next); await flush(); assert.equal(f.live(), false); assert.deepEqual(f.log.slice(-3), ["capture ended", "taken out", "channel closed"]); }
});

test("a screen starts with the modest rate and is looked at again; after the end nothing runs on", async () => {
  const f = await sharing("ann"); assert.equal(f.log[0], "published 700000"); f.link.share.tracksChanged(f.room, { track: f.track } as never); assert.ok(f.timers.some(timer => timer.delayMs === SCREEN_RATE_CHECK_MS));
  f.link.act("stop"); assert.deepEqual([f.timers.length, f.link.share.view.state], [0, "off"]);
});

test("a choice that was cancelled is explained", async () => { const f = await office("ann"); f.refuse(); f.link.act("again"); await flush(); assert.match(f.failures[0]!, /cancelled/); });

test("a second link that was made but is not in use does not decide who sees the screen", async () => {
  const f = await sharing("ann"); connectScreenShare({ audience: f.audience, show() {}, failed() {} }); f.says(talk("ann", "eve")); assert.deepEqual([f.gets("ann"), f.gets("eve")], [true, false]);
});

test("confirmed session loss ends a live display capture even while its office still exists", async () => {
  const f = await sharing("ann");
  f.access.set(false);
  assert.equal(f.live(), false);
  assert.equal(f.link.share.view.state, "off");
  assert.equal(f.timers.length, 0);
  f.link.act("again");
  await flush();
  assert.equal(f.live(), false);
  f.access.set(true);
  await flush();
  assert.equal(f.live(), false);
  assert.equal(f.link.share.view.state, "off");
  f.link.enter(null);
});
test("a display picker completing after session loss stops its tracks without publishing, including after reauth", async () => {
  const f = await office("ann");
  let finish!: () => void;
  f.waitForCapture(
    new Promise<void>((resolve) => {
      finish = resolve;
    }),
  );
  f.link.act("again");
  f.access.set(false);
  f.access.set(true);
  finish();
  await flush();
  assert.equal(f.live(), false);
  assert.equal(
    f.log.some((line) => line.startsWith("published")),
    false,
  );
  assert.equal(f.link.share.view.state, "off");
  f.link.enter(null);
});
