import assert from "node:assert/strict";
import test from "node:test";
import { USER_STATUSES } from "@gammyverse/shared";
import { NAME_TAG, personBadge } from "./personTag";

const channel = (value: number) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
function luminance(colour: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => channel(Number.parseInt(colour.slice(at, at + 2), 16) / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a: string, b: string) => { const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y); return (high + 0.05) / (low + 0.05); };

test("names are large and easy to read for older people", () => {
  assert.ok(NAME_TAG.fontPx >= 16);
  for (const paper of [NAME_TAG.paper, NAME_TAG.ownPaper]) assert.ok(contrast(NAME_TAG.ink, paper) >= 7, paper);
  assert.ok(contrast(NAME_TAG.frame, NAME_TAG.paper) >= 3);
});
test("every status has its own sign, not only its own colour, and white is readable on it", () => {
  const badges = USER_STATUSES.map((status) => personBadge({ status })).filter((badge) => badge !== null);
  assert.equal(badges.length, USER_STATUSES.length - 1, "only somebody who is simply there has none");
  assert.equal(new Set(badges.map((badge) => badge.icon)).size, badges.length);
  for (const badge of [...badges, personBadge({ speaking: true })!, personBadge({ handRaised: true })!]) assert.ok(contrast("#ffffff", badge.colour) >= 4.5, badge.icon);
});
test("a raised hand comes before talking, and talking before the status", () => {
  const status = "lunch", hand = personBadge({ handRaised: true }), talks = personBadge({ speaking: true });
  assert.deepEqual(personBadge({ status, speaking: true, handRaised: true }), hand);
  assert.deepEqual(personBadge({ status, speaking: true }), talks);
  assert.equal(personBadge({}), null);
  assert.equal(personBadge({ status: "unknown" }), null);
});
