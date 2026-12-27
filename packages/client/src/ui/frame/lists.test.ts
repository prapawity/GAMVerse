import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import test from "node:test";
import { chatRows, endOf, NEWEST, rowsUpTo, sightAfter, sightDown, sightUp } from "./chatRows";
import type { ChatMessage, Person } from "./frameState";
import { askToCome, knowsMore, tabsOf, findPeople, listWith, peopleOf } from "./peopleList";
import { LEVEL_BOXES, levelBoxes, levelWord } from "./soundLevel";

const person = (name: string, part: Partial<Person> = {}): Person => ({ id: name, name, picture: null, state: "free", ...part });
const names = (people: readonly Person[]) => people.map((one) => one.name);

test("Ask to come needs a free caller and is never offered to someone already in the talk", () => {
  for (const mine of ["busy", "lunch", "coffee", "soon", "away", "meeting"] as const) {
    assert.equal(askToCome(mine, "free", false), "needsFree");
    assert.equal(askToCome(mine, "free", true), "together");
  }
  assert.equal(askToCome("free", "free", false), "ready");
  assert.equal(askToCome("free", "free", true), "together");
  for (const theirs of ["busy", "meeting", "off"] as const) assert.equal(askToCome("free", theirs, false), "hidden");
});

test("somebody is found by a part of the name, the job or the team, with or without a polite word", () => {
  const people = [person("มานี รักเรียน", { job: "นักวิเคราะห์" }), person("วิชัย ทองดี"), person("Pim", { team: "วิศวกรรม" }), person("คุณากร ใจดี")];
  assert.deepEqual(names(findPeople(people, "วิ").people), ["วิชัย ทองดี", "มานี รักเรียน", "Pim"], "names that begin so come first");
  assert.deepEqual(names(findPeople(people, "คุณวิชัย").people), ["วิชัย ทองดี"]);
  assert.deepEqual(names(findPeople(people, "คุณากร").people), ["คุณากร ใจดี"], "a name may begin like a polite word");
  assert.deepEqual(names(findPeople(people, "PIM").people), ["Pim"]);
  assert.deepEqual(findPeople(people, "zzz").people, []);
  assert.deepEqual(findPeople(people, " Khun Pim ").words, "pim", "only the name is marked");
  assert.equal(findPeople(people, "วิชัย").words, "วิชัย");
});

test("the search finds the right people: any order, two spaces, a polite word, and nobody else", () => {
  const people = [person("มานี รักเรียน"), person("ปรียา แสงจันทร์"), person("วิชัย ทองดี"), person("Manee Rakrian"), person("Msomi Dube"), person("อารี สุขใจ")], found = (typed: string) => names(findPeople(people, typed).people);
  assert.deepEqual(found("อารี"), ["อารี สุขใจ"]);
  assert.deepEqual(names(findPeople(people.slice(0, 5), "อารี").people), [], "without the polite word the rest must begin a name");
  for (const typed of ["วิชัย  ทองดี", "ทองดี วิชัย", "นายวิชัย", "คุณวิชัย ทองดี", "หมอวิชัย"]) assert.deepEqual(found(typed), ["วิชัย ทองดี"], typed);
  for (const typed of ["Mrs Manee", "Mrs. Manee", "ms manee", "Rakrian Manee"]) assert.deepEqual(found(typed), ["Manee Rakrian"], typed);
  for (const typed of ["นางสาวมานี", "ครูมานี", "นางมานี"]) assert.deepEqual(found(typed), ["มานี รักเรียน"], typed);
  assert.deepEqual(found("Msomi"), ["Msomi Dube"]);
  assert.deepEqual(names(findPeople([person("Jos\u00e9")], "Jose\u0301").people), ["Jos\u00e9"], "the same letter, typed in two parts");
});

test("somebody who is chosen elsewhere is in the list: another tab, or without the words that were typed", () => {
  const people = [person("a"), person("b", { state: "off" }), person("c", { myTeam: true })];
  assert.deepEqual(listWith(people, "a", "", "here"), { typed: "", tab: "here" });
  assert.deepEqual(listWith(people, "b", "", "here"), { typed: "", tab: "all" });
  assert.deepEqual(listWith(people, "a", "b", "here"), { typed: "", tab: "here" });
  assert.deepEqual(listWith(people, "c", "c", "here"), { typed: "c", tab: "here" });
  assert.deepEqual(listWith(people, "gone", "x", "team"), { typed: "x", tab: "team" });
});

test("who is near stands before those I talk with often, then the usual order", () => {
  const people = [person("a"), person("b", { often: true }), person("c", { near: true, state: "busy" }), person("d", { state: "off", often: true, myTeam: true })];
  assert.deepEqual(names(peopleOf(people, "here")), ["c", "b", "a"]);
  assert.deepEqual(names(peopleOf(people, "all")), ["c", "b", "d", "a"]);
  assert.deepEqual(names(peopleOf(people, "team")), ["d"]);
});

const message = (id: string, day: number, part: Partial<ChatMessage> = {}): ChatMessage => ({ id, mine: false, name: "Thana", picture: null, atMs: new Date(2026, 11, day, 9).getTime(), text: id, ...part });
test("each day and the first new message have a line, and a file has its own", () => {
  const rows = chatRows([message("1", 24), message("2", 25, { files: [{ name: "a", about: "", url: "#", kind: "file" }] }), message("3", 25, { isNew: true }), message("4", 25, { isNew: true })]);
  assert.deepEqual(rows.map((row) => row.kind), ["day", "message", "day", "message", "file", "new", "message", "message"]);
  assert.equal(new Set(rows.map((row) => row.id)).size, rows.length);
});

test("a page of a chat ends with the lowest row one reads, whole messages only", () => {
  assert.deepEqual(rowsUpTo([40, 40, 40, 40, 40], 5, 100, 10), { from: 3, to: 5 });
  assert.deepEqual(rowsUpTo([40, 40, 40, 40, 40], 4, 100, 10), { from: 2, to: 4 });
  assert.deepEqual(rowsUpTo([40, 300, 40], 2, 100, 10), { from: 1, to: 2 }, "a long message stands alone");
  assert.deepEqual(rowsUpTo([], 0, 100, 10), { from: 0, to: 0 });
});

const ids = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, at) => message(String(from + at), 25));
const see = (sight: typeof NEWEST, messages: readonly ChatMessage[]) => sightAfter(sight, messages, chatRows(messages));
const reading = () => { const messages = ids(10, 15), rows = chatRows(messages), sight = sightUp(see(NEWEST, messages), rows, { from: 4, to: 7 }); return { messages, rows, sight }; };

test("while I read older messages, new ones do not move the page, and the button says so", () => {
  const { messages, rows, sight } = reading();
  assert.equal(sight.lowest, "12");
  assert.equal(endOf(sight, rows), 4);
  const more = [...messages, message("16", 25)], now = see(sight, more);
  assert.deepEqual([now.lowest, now.news, endOf(now, chatRows(more))], ["12", true, 4]);
  assert.equal(see(now, more), now, "nothing new: the very same");
  assert.deepEqual([sightDown(now).lowest, sightDown(now).news], [null, false]);
  assert.equal(see(see(NEWEST, messages), more).news, false, "at the newest one sees it anyway");
});

test("my own message is always shown, also when I have read further up", () => {
  const { messages, sight } = reading(), more = [...messages, message("16", 25, { mine: true })], now = see(sight, more);
  assert.deepEqual([now.lowest, now.news, endOf(now, chatRows(more))], [null, false, chatRows(more).length]);
});

test("older messages that I asked for are shown when they come, and only then", () => {
  const messages = ids(10, 12), rows = chatRows(messages), asked = sightUp(see(NEWEST, messages), rows, { from: 0, to: rows.length }), more = [...ids(7, 9), ...messages];
  assert.equal(asked.lowest, null, "nothing moves before they are there");
  assert.deepEqual([see(asked, more).lowest, see(asked, more).waits], ["9", false], "the last of the older ones, not the line of a day");
  assert.equal(see(see(NEWEST, messages), more).lowest, null, "loaded without a press: nothing moves");
});

test("the meter of the mic says in a word whether one is heard", () => {
  assert.deepEqual([levelBoxes(0), levelBoxes(.5), levelBoxes(2)], [0, LEVEL_BOXES / 2, LEVEL_BOXES]);
  assert.deepEqual([0, .2, .6, 1].map(levelWord), ["settings.noSound", "settings.heardWeak", "settings.heardWell", "settings.heardLoud"]);
});

test("a wish never carries the click of the browser with it", () => {
  const folder = path.dirname(fileURLToPath(import.meta.url));
  for (const file of readdirSync(folder).filter((name) => name.endsWith(".tsx"))) assert.doesNotMatch(readFileSync(path.join(folder, file), "utf8"), /on(Press|Click|Go)=\{wishes\./, file);
});

test("a list of my team and a search by job are offered only where the office knows them", () => {
  const plain = [person("a")];
  assert.deepEqual([tabsOf(plain), knowsMore(plain)], [["here", "all"], false]);
  assert.deepEqual([tabsOf([person("a", { myTeam: true })]), knowsMore([person("a", { job: "x" })])], [["here", "team", "all"], true]);
});
