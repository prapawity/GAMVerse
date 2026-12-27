import assert from "node:assert/strict";
import test from "node:test";
import { plainWords, sayer } from "../words/words";
import { MINUTE_MS } from "./clock";
import { cardChoices } from "./cardChoices";
import { devicePress } from "./devicePress";
import type { FrameState, Matter, Talk } from "./frameState";
import { EMPTY_STATE, NINE } from "./look/emptyState";
import { barAct, mainPlace, onCard, ORDER, placeSteps, returnActions, steps } from "./nextStep";
import { speak, speakAll } from "./said";

const at = (part: Partial<FrameState>): FrameState => ({ ...EMPTY_STATE, ...part }), en = sayer("en");
const said = (part: Partial<FrameState>) => { const [first] = steps(at(part)); return [speak(en, first.text), speakAll(en, first.sub), first.main ? speak(en, first.main.word) : null]; };
const of = (matter: Matter) => { const [first] = steps(at({ matters: [matter] })); return [speak(en, first.text), first.main && speak(en, first.main.word), first.main?.wish, first.others?.map((other) => other.wish)]; };
const meeting = { id: "m", room: "one", title: "Project meeting", place: "Room 1", fromMs: NINE + 25 * MINUTE_MS, toMs: NINE + 85 * MINUTE_MS, mine: true };
const talk: Talk = { kind: "talk", sinceMs: NINE - 12 * MINUTE_MS, myHandUp: false, locked: null, recording: null, people: [{ id: "manee", name: "Manee", picture: null, mic: true, camera: true, talking: false, handUp: false, loudness: 1 }] };
const talking = { ...talk, people: [{ ...talk.people[0], talking: true }] };
const until = NINE + 5 * MINUTE_MS;

/** One of each kind, so that a new kind without a sentence does not compile. */
const MATTERS: { [K in Matter["kind"]]: Matter & { kind: K } } = {
  soundHeld: { kind: "soundHeld" }, deviceProblem: { kind: "deviceProblem", device: "mic", why: "blocked" },
  ownMic: { kind: "ownMic", id: "sound.silent", text: ["sound.silent"], acts: [{ icon: "settings", word: ["sound.choose"], wish: ["helpMic", "choose"] }] },
  ownShare: { kind: "ownShare", id: "asking eve", text: ["shareLine.asking", { names: "Eve" }], acts: [{ icon: "tick", word: ["shareLine.show"], wish: ["ownScreen", "show"] }, { icon: "close", word: ["shareLine.stop"], wish: ["ownScreen", "stop"] }] },
  shareNews: { kind: "shareNews", id: "paused", text: ["shareLine.pausedAlone"], acts: [{ icon: "close", word: ["shareLine.stop"], wish: ["ownScreen", "stop"] }] },
  micNews: { kind: "micNews", id: "sound.offInNewGroup", text: ["sound.offInNewGroup"], acts: [{ icon: "mic", word: ["sound.turnOn"], wish: ["helpMic", "turnOn"] }, { icon: "close", word: ["sound.leaveOff"], wish: ["helpMic", "leaveOff"] }] }, recordAsk: { kind: "recordAsk", id: "r", name: "Thana" }, knock: { kind: "knock", id: "k", name: "Thana" },
  call: { kind: "call", id: "c", person: "thana", name: "Thana", untilMs: until }, askSpeak: { kind: "askSpeak", id: "s", name: "Thana" }, wave: { kind: "wave", id: "thana", name: "Thana" }, noAnswer: { kind: "noAnswer", person: "thana", name: "Thana" },
  noWay: { kind: "noWay" }, locked: { kind: "locked", room: "one", name: "Room 1" }, calling: { kind: "calling", id: "c", name: "Thana", untilMs: until }, knocking: { kind: "knocking", room: "one", name: "Room 1" },
  walkingTo: { kind: "walkingTo", person: "thana", name: "Thana" }, walking: { kind: "walking", to: "Room 1" }, following: { kind: "following", person: "thana", name: "Thana" }, followed: { kind: "followed", id: "thana", name: "Thana" },
  speech: { kind: "speech", id: "s", name: "Thana" }, deskGiven: { kind: "deskGiven" }, freeDesk: { kind: "freeDesk", desk: "d" }, seatHint: { kind: "seatHint" },
  trouble: { kind: "trouble", id: "t", text: ["media.failed"] }, news: { kind: "news", id: "n", icon: "tick", text: ["look.saved"] },
  besideTalk: { kind: "besideTalk", listening: false }, notFree: { kind: "notFree", state: "lunch", hearsNobody: false }, seat: { kind: "seat", state: "free" },
};

test("every matter has its sentence, its next step and its way out", () => {
  assert.deepEqual(of(MATTERS.soundHeld), ["You do not hear the others yet", "Turn on sound", ["unlockSound"], undefined]);
  assert.deepEqual(of(MATTERS.deviceProblem), ["The browser does not allow the mic", "Try again", ["tryDeviceAgain", "mic"], [["putAway", "deviceProblem mic blocked"]]]);
  assert.deepEqual(of(MATTERS.ownMic), ["No microphone input detected. Check the mute switch or select another device.", "Choose a mic", ["helpMic", "choose"], []]);
  assert.deepEqual(of(MATTERS.micNews), ["New conversation. Your microphone is muted.", "Turn on the mic", ["helpMic", "turnOn"], [["helpMic", "leaveOff"]]]);
  assert.deepEqual(of(MATTERS.ownShare), ["Sharing paused. Allow Eve to view your screen?", "Show my screen", ["ownScreen", "show"], [["ownScreen", "stop"]]]);
  assert.deepEqual(of(MATTERS.shareNews), ["Sharing paused. No other participants are present.", "Stop sharing", ["ownScreen", "stop"], []]);
  assert.deepEqual(of(MATTERS.recordAsk), ["Thana requests permission to record the meeting", "Agree", ["answerRecording", "r", true], [["answerRecording", "r", false]]]);
  assert.deepEqual(of(MATTERS.knock), ["Thana knocks", "Allow", ["answerKnock", "k", true], [["answerKnock", "k", false]]]);
  assert.deepEqual(of(MATTERS.call), ["Thana asks you to come", "Go now", ["answerCall", "c", "go"], [["answerCall", "c", "write"], ["answerCall", "c", "no"]]]);
  assert.deepEqual(of(MATTERS.askSpeak), ["Thana requests announcement access", "Allow", ["answerSpeaking", "s", true], [["answerSpeaking", "s", false]]]);
  assert.deepEqual(of(MATTERS.wave), ["Thana waves to you", "Wave back", ["wave", "thana"], [["walkTo", "thana"], ["putAway", "wave thana"]]]);
  assert.deepEqual(of(MATTERS.noAnswer), ["Thana has not answered", "Message", ["write", "thana"], [["putAway", "noAnswer thana"]]]);
  assert.deepEqual(of(MATTERS.noWay), ["Destination inaccessible", "Acknowledged", ["putAway", "noWay"], undefined]);
  assert.deepEqual(of(MATTERS.locked), ["Room 1 is locked", "Knock", ["knock", "one"], undefined]);
  assert.deepEqual(of(MATTERS.calling), ["Calling Thana", "Cancel invitation", ["stopCalling", "c"], undefined]);
  assert.deepEqual(of(MATTERS.knocking), ["Access requested for Room 1", "Cancel request", ["stopKnocking", "one"], undefined]);
  assert.deepEqual(of(MATTERS.walkingTo), ["Walking to Thana", "Stop walking", ["stopWalking"], undefined]);
  assert.deepEqual(of(MATTERS.walking), ["Walking to Room 1", "Stop walking", ["stopWalking"], undefined]);
  assert.deepEqual(of({ kind: "walking", to: null })[0], "Walking there");
  assert.deepEqual(of(MATTERS.following), ["Following Thana", "Stop following", ["follow", null], undefined]);
  assert.deepEqual(of(MATTERS.followed), ["Thana is following you", "Stop follower", ["stopFollower", "thana"], [["putAway", "followed thana"]]]);
  assert.deepEqual(of(MATTERS.speech), ["Thana is making an announcement", "Stop listening", ["stopHearingSpeech", "s"], undefined]);
  assert.deepEqual(of(MATTERS.deskGiven), ["You have a desk now", "See my desk", ["goToMyDesk"], [["putAway", "deskGiven"]]]);
  assert.deepEqual(of(MATTERS.freeDesk), ["This desk is free", "Claim desk", ["takeDesk", "d"], [["putAway", "freeDesk d"]]]);
  assert.deepEqual(of(MATTERS.seatHint), ["Press Shift to roll away on your chair", "Travel by chair", ["setChairRide", true], undefined]);
});

test("beside a talk, not free, a seat, and what did not work", () => {
  assert.deepEqual(of(MATTERS.besideTalk), ["You have left the conversation", "Back to the talk", ["joinTalk"], undefined]);
  assert.deepEqual(of({ kind: "besideTalk", listening: true }).slice(0, 3), ["You only listen", "Join in", ["joinTalk"]]);
  assert.deepEqual(of(MATTERS.notFree).slice(1, 3), ["Free again", ["setMyState", "free"]]);
  assert.deepEqual(of(MATTERS.seat).slice(2), [["sitDown"], [["putAway", "seat"]]]);
  assert.deepEqual(of({ kind: "seat", state: "sitting" }).slice(2), [["standUp"], []]);
  assert.deepEqual(of(MATTERS.trouble).slice(2), [["putAway", "trouble t"], []]);
  assert.equal(of(MATTERS.news)[2], undefined);
});

test("each problem of mic and camera names itself and what helps", () => {
  const problem = (device: "mic" | "camera", why: "blocked" | "missing" | "inUse") => said({ matters: [{ kind: "deviceProblem", device, why }] }).slice(0, 2);
  assert.deepEqual(problem("mic", "missing"), ["No mic found", "Connect the device and try again."]);
  assert.deepEqual(problem("mic", "inUse"), ["Microphone in use by another application", "Close the other application and try again."]);
  assert.deepEqual(problem("camera", "blocked"), ["The browser does not allow the camera", "Press the lock beside the web address and allow it"]);
  assert.deepEqual(problem("camera", "missing"), ["No camera found", "Connect the device and try again."]);
  assert.deepEqual(problem("camera", "inUse"), ["Camera in use by another application", "Close the other application and try again."]);
});

test("the line: lost with its tries, another window, weak", () => {
  assert.deepEqual(said({ line: { state: "lost", tries: 2, nextTryAtMs: NINE + 5_000 } }), ["Connection attempt 2", "Retrying in 5 seconds", null]);
  assert.deepEqual(said({ line: { state: "lost", tries: 3, nextTryAtMs: null } }), ["Connection attempt 3", "", null]);
  assert.deepEqual(said({ line: { state: "elsewhere" } }), ["The office is open in another window", "", null]);
  assert.deepEqual(said({ line: { state: "weak" } }), ["Unstable connection. Audio may be interrupted.", "", null]);
});

test("speaking to all and furnishing", () => {
  assert.deepEqual(said({ audience: { hear: 60, see: 0, toAll: true } }), ["Making an announcement", "The whole office hears you while the mic is on", "End announcement"]);
  const furnish = { room: "", kinds: [], kind: "", find: "", things: [], placing: null, picked: null, canUndo: false, canRedo: false, changed: false, saving: false, problem: null };
  assert.equal(said({ furnish })[0], "Select an object first.");
  assert.equal(said({ furnish: { ...furnish, placing: "sofa" } })[0], "Select a floor position to place the object.");
});

test("a talk says who speaks, who shares, and for how long", () => {
  assert.deepEqual(said({ talk: talking }), ["Manee is talking", "2 people in the conversation · 12 minutes", null]);
  assert.deepEqual(said({ talk }), ["Nobody is talking", "2 people in the conversation · 12 minutes", null]);
  const shared = { by: "manee", name: "Manee", shown: true, screens: 1 };
  assert.equal(said({ talk, shared })[0], "Manee is sharing a screen");
  assert.equal(said({ talk, shared: { ...shared, by: "me" } })[0], "You are sharing your screen");
  assert.equal(said({ talk: talking, shared })[0], "Manee is talking");
  assert.deepEqual(said({ talk: { ...talking, kind: "meeting", title: "Project meeting", untilMs: NINE + 85 * MINUTE_MS } })[1], "Project meeting · until 10:30");
  assert.deepEqual(said({ talk: { ...talking, recording: { name: "Thana", mine: false } } })[1], "Meeting recording in progress · 2 people in the conversation · 12 minutes");
  assert.equal(steps(at({ talk: talking }))[0].look, "live");
});

test("the next appointment: soon, running, later today, already there, none", () => {
  const items = (entry: typeof meeting) => ({ appointments: { state: "ready", items: [entry] } as const });
  assert.deepEqual(said(items(meeting)), ["Project meeting in 25 minutes", "09:30 to 10:30 · Room 1", "Go to the room"]);
  assert.equal(said(items({ ...meeting, fromMs: NINE - MINUTE_MS }))[0], "Project meeting has started");
  assert.deepEqual(said(items({ ...meeting, fromMs: NINE + 61 * MINUTE_MS })), ["Project meeting", "Your next appointment at 10:06 · Room 1", null]);
  assert.equal(said({ ...items(meeting), office: { ...EMPTY_STATE.office, place: "Room 1" } })[2], null);
  assert.deepEqual(said(items({ ...meeting, fromMs: NINE - 9 * MINUTE_MS, toMs: NINE })), ["No more appointments today", "64 people are here", "Search colleagues"]);
  assert.deepEqual(said({ appointments: { state: "loading" }, office: { ...EMPTY_STATE.office, place: "The hall", here: null } }), ["You are at The hall", "", "Search colleagues"]);
  assert.equal(said({ me: { ...EMPTY_STATE.me, atDesk: false } })[2], "Go to my desk");
});

const lunch = (untilMs: number) => at({
  me: { ...EMPTY_STATE.me, state: "lunch" }, matters: [MATTERS.notFree],
  appointments: { state: "ready", items: [{ ...meeting, fromMs: NINE + untilMs }] },
});

test("lunch comes before a booking in 26 minutes, then the booking takes priority from five minutes onwards", () => {
  for (const untilMs of [26 * MINUTE_MS, 5 * MINUTE_MS + 1, 5 * MINUTE_MS, 4 * MINUTE_MS, 0, -MINUTE_MS]) {
    const state = lunch(untilMs), all = steps(state);
    assert.deepEqual(all.slice(0, 2).map(step => step.id), untilMs > 5 * MINUTE_MS
      ? ["notFree lunch", "appointment m"] : ["appointment m", "notFree lunch"]);
    for (const phone of [false, true]) {
      const { bar, card } = placeSteps(all, state, phone);
      assert.equal((phone ? card : bar)?.id, all[0].id);
      assert.deepEqual(returnActions(state, phone, card, bar).map(action => action.wish),
        untilMs > 5 * MINUTE_MS ? [] : [["setMyState", "free"]]);
    }
  }
});

test("leaving a meeting while shown as in a meeting offers rejoin and Free as separate actions", () => {
  const state = at({ me: { ...EMPTY_STATE.me, state: "meeting" }, myRoom: { name: "Room 1", meeting: true, locked: true },
    matters: [{ ...MATTERS.notFree, state: "meeting" }, MATTERS.besideTalk] });
  for (const phone of [false, true]) {
    const { bar, card } = placeSteps(steps(state), state, phone), shown = card ?? bar;
    assert.deepEqual(shown.main?.wish, ["joinTalk"]);
    assert.deepEqual(returnActions(state, phone, card, bar).map(action => action.wish), [["setMyState", "free"]]);
    for (const [language, title, button] of [
      ["th", "ออกจากการประชุมแล้ว", "กลับเข้าประชุม"], ["en", "You have left the meeting", "Back to the meeting"],
    ] as const) {
      assert.equal(speak(sayer(language), shown.text), title);
      assert.equal(speak(sayer(language), shown.brief!.text), language === "th" ? "ออกจากการประชุมแล้ว" : "Left the meeting");
      assert.deepEqual(shown.brief!.sub, []);
      assert.equal(speak(sayer(language), shown.main!.word), button);
    }
  }
  const panel = { ...state, open: "people" as const }, { card, bar } = placeSteps(steps(panel), panel, true);
  assert.deepEqual(returnActions(panel, true, card, bar).map(action => action.wish), [["setMyState", "free"], ["joinTalk"]]);
  assert.deepEqual(returnActions({ ...panel, matters: [] }, true, card, bar).map(action => action.wish), [["setMyState", "free"]]);
});

test("exactly one press returns to Free even with a panel, a talk, a question, or a dismissed phone card", () => {
  for (const mine of ["busy", "lunch", "coffee", "soon", "away", "meeting"] as const) {
    const status = { ...MATTERS.notFree, state: mine };
    for (const phone of [true, false]) for (const open of [null, "people", "me", "chat"] as const) {
      for (const part of [{}, { talk }, { matters: [MATTERS.knock, status] }, { matters: [MATTERS.walking, status] }]) {
        const state = at({ me: { ...EMPTY_STATE.me, state: mine }, open, matters: [status], ...part });
        const { card, bar } = placeSteps(steps(state), state, phone, [`notFree ${mine}`]);
        const visible = [card?.main, !phone && !state.talk ? barAct(bar, open) : undefined, ...returnActions(state, phone, card, bar)];
        assert.deepEqual(visible.filter(action => action?.wish[0] === "setMyState").map(action => action?.wish), [["setMyState", "free"]]);
      }
    }
  }
});

test("the order: only the position of notFree changes as the booking draws near", () => {
  const all = at({
    me: { ...EMPTY_STATE.me, hearsNobody: true },
    line: { state: "weak" }, audience: { hear: 5, see: 0, toAll: true }, talk: talking, appointments: { state: "ready", items: [meeting] },
    furnish: { room: "", kinds: [], kind: "", find: "", things: [], placing: null, picked: null, canUndo: false, canRedo: false, changed: false, saving: false, problem: null }, matters: Object.values(MATTERS).reverse(),
  });
  const kinds = steps({ ...all, nowMs: meeting.fromMs - 4 * MINUTE_MS }).map((step) => step.id.split(" ")[0]);
  assert.deepEqual(kinds, ["soundHeld", "deviceProblem", "ownMic", "ownShare", "recordAsk", "knock", "call", "askSpeak", "onAir", "wave", "noAnswer", "micNews", "noWay", "trouble", "locked", "calling", "knocking", "walkingTo", "walking", "following", "followed", "hearsNobody", "speech", "deskGiven", "news", "shareNews", "besideTalk", "freeDesk", "weak", "seatHint", "furnish", "talk", "appointment", "notFree", "seat", "none"]);
  assert.deepEqual([...ORDER.slice(0, 2), ...kinds], [...ORDER]);
  assert.deepEqual(steps(all).map(step => step.id.split(" ")[0]), kinds.map(kind =>
    kind === "appointment" ? "notFree" : kind === "notFree" ? "appointment" : kind));
  assert.equal(steps({ ...all, line: { state: "lost", tries: 1, nextTryAtMs: null } })[0].id, "lost");
  assert.equal(steps({ ...all, line: { state: "elsewhere" } })[0].id, "elsewhere");
});

test("there is one main button: on the card, in the panel, in the bar, or the mic of a talk", () => {
  const main = (part: Partial<FrameState>, phone = false) => { const state = at(part); return mainPlace(steps(state)[0], state, phone); };
  assert.equal(main({}), "bar");
  assert.equal(main({}, true), "none", "the idle phone has no card");
  assert.equal(main({ matters: [MATTERS.walking] }, true), "card", "Stop remains available");
  assert.equal(main({ open: "people" }), "panel");
  assert.equal(main({ open: "menu" }), "bar");
  assert.equal(main({ open: "menu" }, true), "none", "the panel of a phone covers the map and its card");
  assert.equal(main({ talk }), "mic");
  assert.equal(main({ talk, mic: { state: "on" } }), "none");
  assert.equal(main({ talk, matters: [MATTERS.knock] }), "card");
  assert.equal(main({ open: "chat", matters: [MATTERS.knock] }, true), "card", "somebody waits, so the question comes over the panel too");
  assert.equal(main({ line: { state: "lost", tries: 1, nextTryAtMs: null } }), "card");
  assert.equal(main({ line: { state: "elsewhere" }, open: "chat" }), "card");
});

test("none stays off the phone map and the idle desk action has only one home", () => {
  for (const appointments of [EMPTY_STATE.appointments, { state: "loading" } as const]) {
    for (const atDesk of [false, true]) {
      const state = at({ appointments, me: { ...EMPTY_STATE.me, atDesk } });
      const all = steps(state);
      assert.equal(all[0].id, "none");
      assert.equal(onCard(all[0], state, true), false);
      assert.equal(placeSteps(all, state, true).card, null);
      for (const open of [null, "menu", "me"] as const)
        assert.deepEqual(barAct(all[0], open)?.wish, atDesk ? ["open", "people"] : undefined);
    }
  }
  const [given] = steps(at({ matters: [MATTERS.deskGiven] }));
  assert.deepEqual(barAct(given, null)?.wish, ["goToMyDesk"]);
  for (const open of ["menu", "me"] as const) assert.equal(barAct(given, open), undefined);
});

test("a question stands on the map, in a talk and without one, and the bar still says the rest", () => {
  const state = at({ talk: talking, matters: [MATTERS.knock] }), places = placeSteps(steps(state), state, false);
  assert.equal(places.card?.id, "knock k");
  assert.equal(places.bar.id, "talk");
  const alone = at({ matters: [MATTERS.knock] });
  assert.equal(onCard(steps(alone)[0], alone, false), true);
  assert.equal(placeSteps(steps(alone), alone, false).bar.id, "none");
  const walking = at({ matters: [MATTERS.walking] });
  assert.equal(placeSteps(steps(walking), walking, false).card, null, "what I do myself needs one button only, and the bar has it");
  assert.equal(placeSteps(steps({ ...walking, talk }), { ...walking, talk }, false).card?.id, "walking");
});

test("an open panel keeps the way to the appointment back, but never an answer", () => {
  const appointment = steps(at({ appointments: { state: "ready", items: [meeting] } }))[0], knock = steps(at({ matters: [MATTERS.knock] }))[0];
  assert.equal(barAct(appointment, "people"), undefined);
  assert.ok(barAct(appointment, "chat"));
  assert.ok(barAct(appointment, null));
  assert.ok(barAct(knock, "people"));
});

test("while I hear nobody the screen of a talk says so, on the card or in the bar, with one press to hear again", () => {
  const me = { ...EMPTY_STATE.me, hearsNobody: true };
  assert.deepEqual(said({ me, talk: talking }), ["All participants muted", "", "Resume incoming audio"]);
  assert.deepEqual(steps(at({ me, talk }))[0].main?.wish, ["hearOthers", true]);
  for (const phone of [false, true]) {
    const state = at({ me, talk });
    assert.equal(placeSteps(steps(state), state, phone).card?.id, "hearsNobody");
  }
  for (const matter of [MATTERS.knock, MATTERS.walkingTo, MATTERS.locked]) {
    const state = at({ me, talk, matters: [matter], line: { state: "weak" } }), places = placeSteps(steps(state), state, false);
    assert.deepEqual([places.card?.id.split(" ")[0], places.bar.id], [matter.kind, "hearsNobody"], "somebody who knocks is not hidden by it");
  }
  assert.equal(steps(at({ me })).some((step) => step.id === "hearsNobody"), false, "alone, the next appointment matters more");
  assert.equal(steps(at({ me, matters: [MATTERS.speech] }))[0].id, "hearsNobody");
});

test("a press on mic, camera or share asks for the right thing", () => {
  assert.deepEqual(devicePress("mic", "blocked"), ["tryDeviceAgain", "mic"]);
  assert.deepEqual(devicePress("camera", "blocked"), ["tryDeviceAgain", "camera"]);
  assert.deepEqual(devicePress("share", "blocked"), ["setShare", true]);
  assert.deepEqual((["off", "on", "lost"] as const).map((state) => devicePress("mic", state)), [["setMic", true], ["setMic", false], ["setMic", false]], "off always works, also without a line");
  assert.deepEqual(devicePress("camera", "on"), ["setCamera", false]);
});


test("whoever may speak to everybody can stop with one button, also with the mic off", () => {
  const onAir = (audience: Partial<FrameState["audience"]>) => said({ audience: { hear: 0, see: 0, toAll: false, onAir: true, ...audience } });
  assert.deepEqual(onAir({}), ["Announcement access granted", "The mic is off, so nobody hears you yet", "End announcement"]);
  assert.equal(onAir({ toAll: true })[2], "End announcement"); assert.equal(onAir({ allSee: true })[2], "End announcement");
  assert.notEqual(onAir({ toAll: true })[0], onAir({})[0]);
});

test("whoever has left the talk is not counted in it", () => {
  assert.match(String(said({ talk: { ...talk, people: [...talk.people, { ...talk.people[0], id: "piti", notListening: true }] } })[1]), /^2 people in the conversation/);
});

test("a lost line or a stale speaker who stopped listening leaves only me, also in the brief bar", () => {
  for (const status of [{ lineLost: true }, { notListening: true }]) {
    const person = { ...talking.people[0], ...status };
    const [alone] = steps(at({ talk: { ...talk, people: [person] } }));
    assert.equal(speak(en, alone.text), "No other participants");
    assert.equal(plainWords(speak(sayer("th"), alone.brief!.text)), "ยังไม่มีผู้ร่วมสนทนา");
    assert.equal(speakAll(en, alone.sub), "12 minutes");
    assert.deepEqual(alone.brief!.sub, []);
    assert.equal(alone.look, undefined);
    assert.equal(said({ talk: { ...talk, people: [person, { ...person, id: "two", lineLost: false, notListening: false }] } })[1], "2 people in the conversation · 12 minutes");
  }
});

test("a talk has just started until a whole minute has passed", () => {
  const elapsed = (ms: number, lang: "en" | "th") => {
    const [step] = steps(at({ talk: { ...talk, sinceMs: NINE - ms } }));
    return plainWords(speak(sayer(lang), step.sub.at(-1)!));
  };
  for (const ms of [0, 12_000, MINUTE_MS - 1]) {
    assert.equal(elapsed(ms, "en"), "Just started");
    assert.equal(elapsed(ms, "th"), "เพิ่งเริ่ม");
  }
  assert.equal(elapsed(MINUTE_MS, "en"), "1 minute");
  assert.equal(elapsed(MINUTE_MS, "th"), "1 นาทีแล้ว");
  assert.equal(elapsed(2 * MINUTE_MS, "en"), "2 minutes");
});

test("confirmed rolling journeys use chair status and Stop in both languages without predicting distance", () => {
  for (const [language, there, named, stop] of [
    ["en", "Rolling there", "Rolling to Room 1", "Stop"],
    ["th", "นั่งเก้าอี้ไป", "นั่งเก้าอี้ไป Room 1", "หยุด"],
  ] as const) {
    const say = sayer(language);
    for (const [matter, title] of [[{ kind: "walking", to: null }, there], [{ kind: "walking", to: "Room 1" }, named]] as const) {
      const state = at({ matters: [matter], map: { ...EMPTY_STATE.map, chairRide: { state: "riding" } } });
      const [shown] = steps(state);
      assert.equal(shown.icon, "chair");
      assert.equal(speak(say, shown.text), title);
      assert.equal(speak(say, shown.brief!.text), title);
      assert.equal(speak(say, shown.main!.word), stop);
      assert.deepEqual(shown.main!.wish, ["stopWalking"]);
      assert.equal(steps({ ...state, map: { ...state.map, chairRide: { state: "off" } } })[0].icon, "walk");
    }
  }
});

test("every kind that can become a card can finish without accepting its offer", () => {
  const cases: Partial<FrameState>[] = [
    ...Object.values(MATTERS).map(matter => ({ matters: [matter] })),
    { appointments: { state: "ready", items: [meeting] } },
    { talk, me: { ...EMPTY_STATE.me, hearsNobody: true } },
    { audience: { hear: 3, see: 0, toAll: true } },
    { matters: [{ kind: "seat", state: "sitting" }] },
    { line: { state: "lost", tries: 1, nextTryAtMs: null } }, { line: { state: "elsewhere" } },
  ];
  for (const part of cases) for (const phone of [false, true]) {
    const state = at(part), all = steps(state), { card } = placeSteps(all, state, phone);
    if (!card) continue;
    const choices = cardChoices(card);
    if (choices.dismiss) {
      assert.ok(["soundHeld", "ownMic", "locked", "speech", "seatHint", "besideTalk", "notFree", "seat", "appointment", "hearsNobody", "lost", "elsewhere"].includes(card.id.split(" ")[0]), card.id);
      if (card.id !== "lost" && card.id !== "elsewhere") assert.notEqual(placeSteps(all, state, phone, [card.id]).card?.id, card.id);
    } else {
      const exit = choices.decline ?? choices.stop!;
      assert.ok(choices.acts.includes(exit), card.id);
      assert.ok(["putAway", "answerRecording", "answerKnock", "answerCall", "answerSpeaking", "ownScreen", "helpMic", "stopCalling", "stopKnocking", "stopWalking", "stopSpeakingToAll", "follow"].includes(exit.wish[0]), card.id);
    }
  }
});

test("a queue counts unanswered questions, not the schedule, talk, journey or broadcast", () => {
  const state = at({ talk, appointments: { state: "ready", items: [meeting] }, audience: { hear: 10, see: 0, toAll: true },
    matters: [MATTERS.askSpeak, MATTERS.walking, MATTERS.knock, MATTERS.recordAsk] });
  for (const phone of [false, true]) {
    assert.equal(placeSteps(steps(state), state, phone).card?.id, "recordAsk r");
    assert.equal(placeSteps(steps(state), state, phone).waiting, 2);
    const next = { ...state, matters: state.matters.slice(0, -1) };
    assert.equal(placeSteps(steps(next), next, phone).card?.id, "knock k");
    assert.equal(placeSteps(steps(next), next, phone).waiting, 1);
  }
});

test("editing removes the appointment from both places without suppressing requests", () => {
  const state = at({ appointments: { state: "ready", items: [meeting] } });
  assert.equal(steps(state)[0].main?.wish[0], "goToRoom");
  for (const phone of [false, true]) {
    const shown = placeSteps(steps(state, true), state, phone);
    assert.equal(shown.card, null);
    assert.notEqual(shown.bar.rank, ORDER.indexOf("appointment"));
    assert.equal(placeSteps(steps({ ...state, matters: [MATTERS.knock] }, true), state, phone).card?.id, "knock k");
  }
});

test("idle offers first invitation, choice, return and discovery in order, using members including people who are away", () => {
  const office = { ...EMPTY_STATE.office, all: 1, here: 1 };
  const me = { ...EMPTY_STATE.me, hasDesk: false, atDesk: false };
  const alone = at({ office, me }), member = { ...alone, may: { ...alone.may, invite: false } };
  const idle = (state: FrameState) => steps(state)[0].main?.wish;
  assert.deepEqual(idle(alone), ["open", "invite"]);
  assert.deepEqual(idle({ ...alone, me: EMPTY_STATE.me }), ["open", "invite"]);
  assert.deepEqual(idle({ ...member, me: EMPTY_STATE.me }), ["open", "people"]);
  assert.deepEqual(idle(member), ["open", "desks"]);
  assert.deepEqual(idle({ ...alone, office: { ...office, all: 2 } }), ["open", "desks"]);
  assert.deepEqual(idle({ ...alone, office: { ...office, all: null } }), ["open", "desks"]);
  assert.deepEqual(idle({ ...alone, people: { state: "ready", items: [{ id: "new", name: "New", picture: null, state: "free" }] } }), ["open", "desks"]);
  assert.deepEqual(idle({ ...member, me: { ...me, hasDesk: true } }), ["goToMyDesk"]);
  assert.equal(steps(alone, true)[0].main, undefined);
  assert.equal(barAct(steps(member)[0], "desks"), undefined);
});
