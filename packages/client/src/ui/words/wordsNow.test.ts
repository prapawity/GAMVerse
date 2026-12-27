import assert from "node:assert/strict";
import test from "node:test";
import { personSettings } from "../../settings/browserSettings";
import { plainWords } from "./words";
import { wordsNow } from "./wordsNow";

test("a sentence is made in the language of the moment in which it is read", () => {
  const before = personSettings.shown().language, words = wordsNow({ wait: "who.wait", short: ["who.passwordShort", { least: 8 }] });
  personSettings.change({ language: "en" });
  assert.deepEqual([words.wait, words.short], ["Please wait…", "This password is too short. Take at least 8 characters."]);
  personSettings.change({ language: "th" });
  assert.deepEqual([words.wait, words.short].map(plainWords), ["กรุณารอสักครู่…", "กรุณากำหนดรหัสผ่านอย่างน้อย 8 ตัวอักษร"]);
  personSettings.change({ language: before });
});
