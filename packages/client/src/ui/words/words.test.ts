import assert from "node:assert/strict";
import test from "node:test";
import { WORD_PARTS, WORDS } from "./table";
import { KEPT_WHOLE, plainWords, sayer, wordsIn, type Words } from "./words";

const ENTRIES = Object.entries(WORDS) as [string, Words][];
const forms = (words: Words): string[] => typeof words.en === "string" ? [words.en] : [words.en.one, words.en.other];
const placesIn = (text: string): string => [...text.matchAll(/\{(\w+)\}/g)].map((found) => found[1]).sort().join(",");
const THAI = /[\u0e01-\u0e5b]/;

test("every key has its text in Thai and in English", () => {
  for (const [key, words] of ENTRIES) {
    assert.match(words.th, THAI, `${key} has no Thai`);
    for (const text of forms(words)) {
      assert.ok(text.trim().length > 0, `${key} has no English`);
      assert.doesNotMatch(text, THAI, `${key} is Thai where English belongs`);
    }
  }
});

test("both languages have the same places for names and numbers, and counting has its number", () => {
  for (const [key, words] of ENTRIES) {
    for (const text of forms(words)) assert.equal(placesIn(text), placesIn(words.th), key);
    if (typeof words.en !== "string") assert.match(words.th, /\{count\}/, `${key} counts, so it needs {count}`);
  }
});

test("no key stands in two parts of the table", () => {
  assert.equal(WORD_PARTS.reduce((all, part) => all + Object.keys(part).length, 0), ENTRIES.length);
});

test("names and numbers go to their places, one and many are told apart", () => {
  const th = sayer("th"), en = sayer("en");
  assert.equal(th("people.walkTo", { name: "มานี" }), "เดินไปหา มานี");
  assert.equal(en("people.walkTo", { name: "Manee" }), "Walk to Manee");
  assert.equal(en("heard.by", { count: 1 }), "1 person hears you");
  assert.equal(en("heard.by", { count: 5 }), "5 people hear you");
  assert.equal(en("heard.by", { count: 1200 }), "1,200 people hear you");
  assert.equal(plainWords(th("heard.by", { count: 1 })), "1 คนได้ยินคุณ");
  assert.equal(en("people.walkTo", { name: "{count} $& O'Neil" }), "Walk to {count} $& O'Neil", "a name is never read as a pattern");
  assert.equal(sayer("th"), th);
});

test("the repeating mark of Thai stays with its word", () => {
  assert.equal(wordsIn("th", { th: "ต่าง ๆ", en: "various" }), "ต่าง\u00a0ๆ");
});

test("a name never sticks to a Thai word, whatever letters it is written in", () => {
  for (const [key, words] of ENTRIES) assert.doesNotMatch(words.th, /[\u0e00-\u0e7f]\{\w+\}|\{\w+\}[\u0e00-\u0e7f]/, key);
});

test("Thai words of two halves stay on one line", () => {
  assert.equal(wordsIn("th", { th: "อยู่ตอนนี้", en: "Here now" }), "อยู่ตอน\u2060นี้");
  assert.equal(plainWords(sayer("th")("voice.stopHearing")), "ปิดหูฟังและตั้งสถานะไม่ว่าง");
  for (const word of KEPT_WHOLE) assert.equal(word.split("|").length, 2, word);
});

test("Thai controls use explicit action names and formal device terminology", () => {
  const th = sayer("th");
  assert.equal(plainWords(th("set.shareTry")), "ทดสอบการแชร์หน้าจอ");
  for (const [key, words] of ENTRIES) {
    assert.doesNotMatch(words.th, /แชร์จอ|ลองเลย|เน็ตหลุด|ไม่เจอ|ข้างหลังฉัน|ห้องจริง|ให้หน่อย|ยังไง/, key);
  }
});

test("the words sound like an office, not like a game", () => {
  for (const [key, words] of ENTRIES) assert.doesNotMatch([words.th, ...forms(words)].join(" "), /ท่าทาง|เดินออก|Gesture|Walk away|Unmute|Spotlight|Props|\bQuests?\b|Avatar/i, key);
});

/** Never runs: the type check reads it. Each line must be refused, else a wrong text could reach a screen. */
export function refusedByTheTypeCheck(): void {
  const say = sayer("en");
  // @ts-expect-error there is no such key
  say("people.fly");
  // @ts-expect-error the name is missing
  say("people.walkTo");
  // @ts-expect-error the place has another name
  say("people.walkTo", { person: "Manee" });
  // @ts-expect-error English is missing
  const half = { "a.key": { th: "ไทย" } } as const satisfies Record<string, Words>;
  void half;
}

test("Office labels use consistent formal status and navigation terms", () => {
 assert.equal(plainWords(sayer("th")("person.free")), "พร้อมสนทนา");
 assert.equal(plainWords(sayer("en")("person.free")), "Available");
 assert.equal(plainWords(sayer("th")("people.hereNow")), "ออนไลน์");
 assert.equal(plainWords(sayer("th")("chat.wholeOffice")), "แชตส่วนกลาง");
 assert.equal(plainWords(sayer("th")("places.shared")), "พื้นที่ส่วนกลาง");
});
