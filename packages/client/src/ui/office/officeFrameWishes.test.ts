import assert from "node:assert/strict";
import test from "node:test";
import { grant, type Wish } from "../frame/frameWishes";
import { officeFrameWishes, type OfficeActs, type OfficeNow } from "./officeFrameWishes";
import { person, zone } from "./testOffice";

/** Writes down every act and everything that is opened or said. */
function office(part: Partial<OfficeNow> = {}, answers: Readonly<Record<string, unknown>> = {}) {
  const log: string[] = [];
  const recorder = (path: string): unknown => new Proxy(() => undefined, {
    get: (_, name) => recorder(path ? `${path}.${String(name)}` : String(name)),
    apply: (_, __, args: unknown[]) => { log.push([path, ...args.map((one) => typeof one === "string" ? one : JSON.stringify(one) ?? "-")].join(" ")); return answers[path] ?? true; },
  });
  const now: OfficeNow = { me: "me", here: [["s-ann", person("ann")]], zones: [zone("one")], places: [], seat: null, meetNotice: null, callers: { c: "ann" }, speaking: [], asked: [], noVoice: null, onAir: false, has3d: true, nextScreen: null, ...part };
  return { log, wishes: officeFrameWishes(now, recorder("ui") as never, recorder("") as OfficeActs) };
}

test("mic, camera and screen go on only where somebody can receive them, and always off", () => {
  const { log, wishes } = office({ noVoice: ["talk.needed"] });
  wishes.setMic(true); wishes.setCamera(true); wishes.setShare(true);
  assert.ok(log.length === 3 && log.every((line) => line.startsWith("ui.tell [\"talk.needed\"]")));
  log.length = 0;
  wishes.setMic(false); wishes.setCamera(false); wishes.setShare(false);
  assert.deepEqual(log, ["voice.mic false", "voice.camera false", "voice.share false"]);
});

test("the answer about my screen goes to the talk also while I speak to everybody; sharing again needs a talk", () => {
  const onAir = office({ onAir: true }); for (const act of ["again", "show", "close", "stop"] as const) onAir.wishes.ownScreen(act);
  assert.deepEqual(onAir.log, ["voice.ownScreen again", "voice.ownScreen show", "voice.ownScreen close", "voice.ownScreen stop"], "nothing of it goes to the whole office");
  const { log, wishes } = office({ noVoice: ["talk.needed"] }); wishes.ownScreen("again"); wishes.ownScreen("stop"); assert.equal(log.length, 2); assert.match(log[0]!, /^ui\.tell .*talk\.needed/); assert.equal(log[1], "voice.ownScreen stop");
});

test("a wish about somebody who has just left says so and sends nothing", () => {
  const { log, wishes } = office();
  wishes.wave("bob"); wishes.follow("bob"); wishes.askToCome("bob"); wishes.walkTo("bob");
  assert.equal(log.length, 4);
  assert.ok(log.every((line) => line.startsWith("ui.tell [\"way.leftPerson\"")));
});

test("the browser sends whom I want, never where I am", () => {
  const { log, wishes } = office();
  wishes.follow("ann"); wishes.wave("ann");
  assert.deepEqual(log, ["journeys.reset", 'send follow-player {"targetSessionId":"s-ann"}', 'send wave {"targetSessionId":"s-ann"}', "waves.dismiss ann"]);
});

test("a walk closes the panel only when it began", () => {
  const goes = office(), stays = office({}, { "journeys.toPlace": false });
  goes.wishes.goToRoom("one"); stays.wishes.goToRoom("one"); stays.wishes.goToRoom("gone");
  assert.equal(goes.log.at(-1), "ui.open null");
  assert.equal(stays.log.length, 2);
  assert.match(stays.log[1], /way\.roomGone/);
});

test("a walk to a place goes to the free ground that the list gives, not into the fountain in its middle", () => {
  const { log, wishes } = office({ zones: [zone("square", { x: 0, z: 0 })], places: [{ id: "square", name: "Square", kind: "shared", at: { x: 0, z: 3 } }] });
  wishes.goToRoom("square");
  assert.equal(log[0], 'journeys.toPlace {"x":0,"z":3}');
});

test("speaking to all: ask, take the question back, stop", () => {
  const asks = office(), waits = office({ asked: [{ id: "q", targetUsername: "ann" }] as never }), speaks = office({ speaking: ["ann"] });
  for (const { wishes } of [asks, waits, speaks]) wishes.askToSpeakToAll("ann");
  assert.match(asks.log[0], /"action":"request"/); assert.match(waits.log[0], /"action":"cancel","requestId":"q"/); assert.match(speaks.log[0], /"action":"stop"/);
});

test("a call: go drops my own walk, write opens the chat with the caller, and one that is gone does neither", () => {
  const go = office(), write = office(), gone = office({}, { "meet.act": false });
  go.wishes.answerCall("c", "go"); write.wishes.answerCall("c", "write"); gone.wishes.answerCall("c", "write");
  assert.deepEqual(go.log, ["meet.act c accept", "journeys.reset"]);
  assert.deepEqual(write.log, ["meet.act c decline", "ui.open chat", "ui.showChat dm:ann"]);
  assert.equal(gone.log.length, 1);
});

test("consent to a recording is what was pressed", () => {
  const { log, wishes } = office();
  wishes.answerRecording("r", false); wishes.answerRecording("r", true);
  assert.deepEqual(log, ["recording.answer false", "recording.answer true"]);
});

test("3D on a computer that cannot show it says why", () => {
  const { log, wishes } = office({ has3d: false });
  wishes.setView("eyes"); wishes.setView("2d");
  assert.match(log[0], /need3d/); assert.equal(log[1], "map.show 2d");
});

test("what has an owner is put away there, the rest only in this window", () => {
  const { log, wishes } = office();
  for (const step of ["done 1", "wave ann", "deviceProblem mic blocked", "trouble voice", "trouble micAfterLoss", "deskGiven", "trouble walk", "trouble meet", "trouble booking b1", "seat"]) wishes.putAway(step);
  assert.deepEqual(log, ["ui.setDone null", "waves.dismiss ann", "voice.forgetTrouble", "voice.forgetTrouble", "voice.leaveMicOff", "desks.forgetNews", "journeys.close", "meet.clearNotice", "bookings.closeNews b1", "ui.putAway seat"]);
});

test("what a button wants is exactly what the office is told", () => {
  const table: readonly (readonly [Wish, ...string[]])[] = [
    [["answerKnock", "k", true], 'room.command {"action":"admit","knockId":"k"}'], [["answerKnock", "k", false], 'room.command {"action":"decline","knockId":"k"}'],
    [["lockRoom", true], 'room.command {"action":"lock"}'], [["lockRoom", false], 'room.command {"action":"unlock"}'], [["knock", "one"], 'room.command {"action":"knock"}'], [["stopKnocking", "one"], 'room.command {"action":"cancel-knock"}'],
    [["record", true], "recording.ask"], [["record", false], "recording.stop"], [["leaveTalk"], "voice.listen off", "journeys.leftTalk"], [["joinTalk"], "voice.listen join"],
    [["hearOthers", false], "app.saveStatus do-not-disturb"], [["hearOthers", true], "app.saveStatus available"],
    [["setMyState", "free"], "app.saveStatus available"], [["askToCome", "ann"], "meet.create join-me s-ann"],
    [["stopSpeakingToAll"], 'send spotlight {"action":"stop","targetUsername":"me"}'], [["answerSpeaking", "q", true], 'send spotlight {"action":"respond","requestId":"q","accept":true}'],
    [["allMicsOff"], "voice.turnOff microphone null"], [["allCamerasOff"], "voice.turnOff camera null"], [["allScreensOff"], "voice.turnOff screen_share null"], [["turnOff", "ann", "camera"], "voice.turnOff camera ann"],
    [["tryDeviceAgain", "mic"], "voice.forgetTrouble", "voice.mic true"], [["tryDeviceAgain", "camera"], "voice.forgetTrouble", "voice.camera true"],
    [["raiseHand", true], 'send hand-raise {"raised":true}'], [["stopCalling", "c"], "meet.act c cancel"], [["stopFollower", "s-ann"], 'send follow-cancel {"followerSessionId":"s-ann"}'],
    [["walkTo", "ann"], "waves.dismiss ann", "journeys.toPerson s-ann", "ui.open null"], [["seeLarge", { person: "ann" }], 'ui.seeLarge {"person":"ann"}'],
  ];
  for (const [wish, ...expected] of table) { const { log, wishes } = office(); grant(wishes, wish); assert.deepEqual(log, expected, wish.join(" ")); }
});

test("while I speak to everybody the one mic button switches that mic, also where nobody is near, and off ends both", () => {
  const { log, wishes } = office({ onAir: true, noVoice: ["talk.needed"] });
  wishes.setMic(true); wishes.setMic(false); wishes.setCamera(false); wishes.setShare(false);
  assert.deepEqual(log, ["air mic true", "air mic false", "voice.mic false", "air camera false", "voice.camera false", "air share false", "voice.share false"]);
});

test("the dock opens the existing toy box and Menu still controls zoom", () => {
  const { wishes, log } = office();
  wishes.openToys();
  wishes.zoom(1);
  wishes.zoom(-1);
  assert.deepEqual(log, ["map.openToys", "map.zoom 1", "map.zoom -1"]);
});


test("gesture and hand thing choices send ids and clear requests through the server without closing the menu", () => {
  const { wishes, log } = office();
  wishes.gesture("wai"); wishes.gesture("wai"); wishes.handThing("coffee"); wishes.gesture(""); wishes.handThing("");
  assert.deepEqual(log, ['send gesture {"id":"wai"}', 'send gesture {"id":"wai"}', 'send thing {"id":"coffee"}', 'send gesture {"id":""}', 'send thing {"id":""}']);
});

test("the signature dance toggle stays distinct from a catalog gesture request", () => {
  const { wishes, log } = office();
  wishes.openTool("dance");
  wishes.gesture("dance");
  assert.deepEqual(log, ['send dance {"toggle":true}', 'send gesture {"id":"dance"}']);
});

test("room entry keeps the requested walking tab while ordinary booking links keep the default", () => {
  const {log,wishes} = office();
  wishes.open("rooms","walk");wishes.open("rooms");
  assert.deepEqual(log,["ui.open rooms walk","ui.open rooms"]);
});

test("looking at a free desk only walks to its zone, returning after a claim uses the stable id", () => {
  const { log, wishes } = office({ zones: [zone("area", { kind: "private", x: 2, z: 4 })] });
  wishes.goToRoom("area");
  assert.deepEqual(log, ['journeys.toPlace {"x":2,"z":4}', "ui.open null"]);
  log.length = 0;
  wishes.walkToClaimedDesk("stable");
  assert.deepEqual(log, ["journeys.toDesk stable", "ui.open null"]);
});

test("a press on a map walks to that place and shows the way, and a walk that cannot begin leaves the map open", () => {
  const goes = office(); goes.wishes.walkToPlace({ x: 4, z: -7 });
  assert.deepEqual(goes.log, ['journeys.toPlace {"x":4,"z":-7}', "ui.open null", "ui.setWhole false"]);
  const stays = office({}, { "journeys.toPlace": false }); stays.wishes.walkToPlace({ x: 4, z: -7 });
  assert.deepEqual(stays.log, ['journeys.toPlace {"x":4,"z":-7}']);
});
