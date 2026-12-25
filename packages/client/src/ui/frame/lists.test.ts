import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import test from "node:test";
import { chatRows, pagesFromNewest } from "./chatRows";
import type { ChatMessage, Person } from "./frameState";
import { findPeople, peopleOf, searchWords } from "./peopleList";
import { LEVEL_BOXES, levelBoxes, levelWord } from "./soundLevel";

const person = (name: string, part: Partial<Person> = {}): Person => ({ id: name, name, picture: null, state: "free", ...part });
const names = (people: readonly Person[]) => people.map((one) => one.name);

test("somebody is found by a part of the name, the job or the team, with or without a polite word", () => {
  const people = [person("มานี รักเรียน", { job: "นักวิเคราะห์" }), person("วิชัย ทองดี"), person("Pim", { team: "วิศวกรรม" }), person("คุณากร ใจดี")];
  assert.deepEqual(names(findPeople(people, "วิ")), ["วิชัย ทองดี", "มานี รักเรียน", "Pim"], "names that begin so come first");
  assert.deepEqual(names(findPeople(people, "คุณวิชัย")), ["วิชัย ทองดี"]);
  assert.deepEqual(names(findPeople(people, "คุณากร")), ["คุณากร ใจดี"], "a name may begin like a polite word");
  assert.deepEqual(names(findPeople(people, "PIM")), ["Pim"]);
  assert.deepEqual(findPeople(people, "zzz"), []);
  assert.equal(searchWords(" Khun Pim "), "pim");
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

test("pages of a chat are counted from the newest, whole messages only", () => {
  assert.deepEqual(pagesFromNewest([40, 40, 40, 40, 40], 100, 10), [{ from: 3, to: 5 }, { from: 1, to: 3 }, { from: 0, to: 1 }]);
  assert.deepEqual(pagesFromNewest([40, 300, 40], 100, 10), [{ from: 2, to: 3 }, { from: 1, to: 2 }, { from: 0, to: 1 }], "a long message stands alone");
  assert.deepEqual(pagesFromNewest([], 100, 10), [{ from: 0, to: 0 }]);
});

test("the meter of the mic says in a word whether one is heard", () => {
  assert.deepEqual([levelBoxes(0), levelBoxes(.5), levelBoxes(2)], [0, LEVEL_BOXES / 2, LEVEL_BOXES]);
  assert.deepEqual([0, .2, .6, 1].map(levelWord), ["settings.noSound", "settings.heardWeak", "settings.heardWell", "settings.heardLoud"]);
});

test("a wish never carries the click of the browser with it", () => {
  const folder = path.dirname(fileURLToPath(import.meta.url));
  for (const file of readdirSync(folder).filter((name) => name.endsWith(".tsx"))) assert.doesNotMatch(readFileSync(path.join(folder, file), "utf8"), /on(Press|Click|Go)=\{wishes\./, file);
});
