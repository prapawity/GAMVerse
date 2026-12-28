import assert from "node:assert/strict";
import test from "node:test";
import { plainWords, sayer } from "../words/words";
import { anyCamera, hasShare, onlyMyCamera } from "./facePlaces";
import type { Talk, TalkPerson } from "./frameState";
import { talkButton, talkCount, talkRoster, talkVoice } from "./talkRoster";

const person = (id: string): TalkPerson => ({
  id, name: id, picture: "portrait", mic: true, camera: false, talking: false, handUp: false, loudness: 1,
});
const talk: Talk = {
  kind: "talk", sinceMs: 0, myHandUp: false, locked: null, recording: null, people: ["a", "b", "c", "d", "e", "f", "g"].map(person),
};

test("the first four names stay put even as people outside the list speak or raise a hand", () => {
  for (const speaker of talk.people) {
    const { shown, more } = talkRoster(talk.people.map(p => ({ ...p, talking: p === speaker, handUp: p.id === "g" })));
    assert.deepEqual(shown.map(p => p.id), ["a", "b", "c", "d"]);
    assert.equal(more, 3);
  }
  const pair = talk.people.slice(1, 3);
  assert.deepEqual(talkRoster(pair), { shown: pair, more: 0 });
  assert.deepEqual(talkRoster([]), { shown: [], more: 0 });
});

test("the phone counts me and listeners, keeping absent colleagues visible with their state", () => {
  const people = [{ ...person("a"), mic: false }, { ...person("b"), notListening: true }, { ...person("c"), lineLost: true }];
  const count = talkCount({ talk: { ...talk, kind: "meeting", people } });
  assert.equal(count, 2);
  assert.deepEqual(talkRoster(people).shown.map(person => talkVoice(person, false).word), ["tile.micOff", "tile.notListening", "tile.lineLost"]);
  assert.equal(talkCount({ talk: null }), 0);
  const th = sayer("th"), en = sayer("en");
  assert.equal(plainWords(talkButton(th, count)), "ผู้ร่วมสนทนา 2");
  assert.equal(talkButton(en, count), "Participants (2)");
  const alone = talkCount({ talk: { ...talk, people: people.slice(1) } });
  assert.equal(alone, 1);
  assert.equal(plainWords(talkButton(th, alone)), "เฉพาะคุณ");
  assert.equal(talkButton(en, alone), "Only you");
  assert.equal(plainWords(th("talk.showNames")), "แสดงรายชื่อบนแผนที่");
  assert.equal(en("talk.showNames"), "Show names on the map");
});

test("line and listening problems outrank a stale speaker, and every state has an icon and words", () => {
  const mic = person("a"), hand = { ...mic, handUp: true }, talking = { ...hand, talking: true };
  const lost = { icon: "line", off: true, word: "tile.lineLost" };
  assert.deepEqual(talkVoice(talking, true), lost);
  assert.deepEqual(talkVoice({ ...talking, lineLost: true, notListening: true }, false), lost);
  assert.deepEqual(talkVoice({ ...talking, notListening: true }, false), { icon: "ear", off: true, word: "tile.notListening" });
  assert.deepEqual(talkVoice(talking, false), { icon: "talking", word: "tile.talking" });
  assert.deepEqual(talkVoice(hand, false), { icon: "hand", word: "tile.handUp" });
  assert.deepEqual(talkVoice(mic, false), { icon: "mic", word: "tile.micOn" });
  assert.deepEqual(talkVoice({ ...mic, mic: false }, false), { icon: "mic", off: true, word: "tile.micOff" });
});

test("portraits are not cameras, but my camera or a camera beyond the four names counts", () => {
  const camera = { state: "off" } as const;
  assert.equal(anyCamera({ camera, talk }), false);
  assert.equal(anyCamera({ camera: { state: "on" }, talk }), true);
  assert.equal(anyCamera({ camera: { state: "lost" }, talk }), true);
  assert.equal(anyCamera({ camera, talk: { ...talk, people: [...talk.people, { ...person("last"), camera: true }] } }), true);
});

test("only my running or paused camera gets a preview, including when remote cameras are beyond the roster", () => {
  assert.equal(onlyMyCamera({ camera: { state: "off" }, talk }), false);
  for (const state of ["on", "lost"] as const) {
    assert.equal(onlyMyCamera({ camera: { state }, talk }), true);
    assert.equal(onlyMyCamera({ camera: { state }, talk: { ...talk, people: [...talk.people, { ...person("last"), camera: true }] } }), false);
  }
});

test("both my own and a colleague's shared screen count before or after opening the stage", () => {
  assert.equal(hasShare({ shared: null, share: { state: "off" } }), false);
  assert.equal(hasShare({ shared: null, share: { state: "on" } }), true);
  for (const shown of [true, false]) {
    assert.equal(hasShare({ shared: { by: "a", name: "A", screens: 1, shown }, share: null }), true);
  }
});
