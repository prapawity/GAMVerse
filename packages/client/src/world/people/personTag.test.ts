import assert from "node:assert/strict";
import test from "node:test";
import { contrastRgb, hexRgb, USER_STATUSES } from "@gammyverse/shared";
import { personSettings } from "../../settings/browserSettings";
import { NAME_TAG, nameScale, PERSON_TAG, personBadge, standsAlone } from "./personTag";

const contrast = (a: string, b: string) => contrastRgb(hexRgb(a), hexRgb(b));

test("names are large and easy to read for older people", () => {
  assert.ok(NAME_TAG.fontPx >= 16);
  for (const paper of [NAME_TAG.paper, NAME_TAG.ownPaper]) assert.ok(contrast(NAME_TAG.ink, paper) >= 7, paper);
  for (const { paper, ink, frame } of [PERSON_TAG.others, PERSON_TAG.own]) { assert.ok(contrast(ink, paper) >= 7, paper); assert.ok(contrast(frame, paper) >= 7, "the edge is seen on every floor"); }
  assert.notEqual(PERSON_TAG.own.paper, PERSON_TAG.others.paper, "I find my own name at once");
  assert.ok(contrast(NAME_TAG.frame, NAME_TAG.paper) >= 3);
});
test("every status has its own sign, not only its own colour, and white is readable on it", () => {
  const badges = USER_STATUSES.map((status) => personBadge({ status })!);
  assert.equal(badges.filter(Boolean).length, USER_STATUSES.length, "also somebody who is free");
  assert.equal(new Set(badges.map((badge) => badge.icon)).size, badges.length);
  for (const badge of [...badges, personBadge({ speaking: true })!, personBadge({ handRaised: true })!]) assert.ok(contrast("#ffffff", badge.colour) >= 4.5, badge.icon);
});
test("a raised hand comes before talking, and talking before the status", () => {
  const status = "lunch", hand = personBadge({ handRaised: true }), talks = personBadge({ speaking: true });
  assert.deepEqual(personBadge({ status, speaking: true, handRaised: true }), hand);
  assert.deepEqual(personBadge({ status, speaking: true }), talks);
  assert.deepEqual(personBadge({}), personBadge({ status: "available" }));
  assert.equal(personBadge({ status: "unknown" }), null);
});
test("without room for the name only a sign that says something stays", () => {
  assert.deepEqual([standsAlone(personBadge({})), standsAlone(personBadge({ status: "lunch" })), standsAlone(personBadge({ speaking: true })), standsAlone(null)], [false, true, true, false]);
});
test("names grow with the letters that the person has chosen", () => {
  const before = personSettings.settings().letters;
  try { personSettings.change({ letters: 150 }); assert.equal(nameScale(), 1.5); } finally { personSettings.change({ letters: before }); }
});
