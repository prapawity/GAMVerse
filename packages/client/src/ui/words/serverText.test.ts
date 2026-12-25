import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { USERNAME_RULE_TEXT } from "@gammyverse/shared";
import { serverTextIn } from "./serverText";
import { SERVER_THAI } from "./serverThai";

const th = (text: string) => serverTextIn("th", text), THAI = /[฀-๿]/;

test("a known sentence is Thai, with the numbers and names of the server", () => {
  assert.equal(th("The sign-in name or the password is not right."), "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง");
  assert.equal(th("This office is full (150 people)."), "ออฟฟิศนี้เต็มแล้ว (150 คน)");
  assert.equal(th("Too many tries. Try again in 12 minutes."), "ลองหลายครั้งเกินไป ลองใหม่ในอีก 12 นาที");
  assert.equal(th("This sign-in name is not free. Try somchai.2."), "มีคนใช้ชื่อผู้ใช้นี้แล้ว ลองใช้ somchai.2");
  assert.match(th(`This sign-in name does not work. ${USERNAME_RULE_TEXT}`), /^ใช้ชื่อผู้ใช้นี้ไม่ได้ ใช้ตัวอักษรอังกฤษหรือตัวเลข \d+ ถึง \d+ ตัว/);
});

test("an unknown sentence stays as it came, also beside a known one, and English stays English", () => {
  for (const text of ["Something new happened.", "Saved. Something new happened."]) assert.equal(th(text), text);
  assert.equal(serverTextIn("en", "Office not found."), "Office not found.");
});

test("every Thai sentence is Thai and uses only the places of its English one", () => {
  for (const [english, thai] of Object.entries(SERVER_THAI)) {
    assert.match(thai, THAI, english);
    for (const [place] of thai.matchAll(/\{\w+\}/g)) assert.ok(english.includes(place), english);
  }
});

/** Files whose sentences only programs, their logs or people who look after GAMVerse see. */
const NOT_FOR_PEOPLE = /infra\/|entrypoints\/|google(Maintainer|Tokens)|identityRepository|platformRole|platformFeatureUpdate|diagnosticEndpoints|helpContactEndpoint|passwordResetEndpoints|refurnish|routeSearch|media\/(service|privateMediaEpoch|conversationGrant)|deskAssignmentControl|activity\.ts|integration|middleware/;
/** Sentences of the other files that never reach a screen of a normal person: the program is set up wrongly, or a request that our own pages never send. */
const INTERNAL = /PostgreSQL|requires? the database|^Maintainer access|maintainer account|Suspension status|suspend|demoted|Origin is|ROOM_MAX|Invalid chat (cursor|scope|read|history)|storage failed|revocation failed|Desk access storage|deadline|availability access denied|cleanup|Could not (record|refresh|remove (departed|proximity))|A valid office|belongs to another office|^(Upload|Google) |request queue|Imported|Unknown platform|^The database did not answer/;

test("every sentence that the server says to people has Thai", () => {
  const root = new URL("../../../../server/src/", import.meta.url), missing: string[] = [];
  for (const file of readdirSync(root, { recursive: true, encoding: "utf8" })) {
    if (!file.endsWith(".ts") || file.endsWith(".test.ts") || NOT_FOR_PEOPLE.test(file)) continue;
    for (const [, sentence] of readFileSync(new URL(file, root), "utf8").matchAll(/"([A-Z][^"\n]{8,}[.!?])"/g)) if (!INTERNAL.test(sentence!) && !THAI.test(th(sentence!))) missing.push(`${file}: ${sentence}`);
  }
  assert.deepEqual(missing, []);
});

test("an office that was only half made says so in Thai, with the reason", () => {
  assert.equal(th("Office created, but its generated map could not be saved: ลองอีกครั้ง"), "สร้างออฟฟิศแล้ว แต่บันทึกแผนที่ไม่ได้ ลองอีกครั้ง");
  assert.equal(th("Office created and map saved, but its furniture could not be saved: the server stored 3 of 9 items. Please open Edit map and save the props again."), "สร้างออฟฟิศและแผนที่แล้ว แต่เก็บของในห้องได้ 3 จาก 9 ชิ้น เปิดแต่งห้อง แล้วบันทึกอีกครั้ง");
  assert.equal(th("GAMVerse did not answer. Nothing was created. Try again."), "GAMVerse ไม่ตอบ ยังไม่ได้สร้างอะไร ลองอีกครั้ง");
});
