import assert from "node:assert/strict";
import test from "node:test";
import { HELP_CONTACT_MAX_CHARACTERS, isInvitationView, normalizeHelpContact } from "./entryRefusal.js";

test("an answer about an invitation is complete or not used", () => {
  assert.equal(isInvitationView({ valid: false }), true);
  assert.equal(isInvitationView({ valid: true, officeName: "Garden House", inviterName: null }), true);
  for (const broken of [null, "x", {}, { valid: true }, { valid: true, officeName: "Garden House", inviterName: 5 }]) assert.equal(isInvitationView(broken), false);
});

test("the contact is one short line", () => {
  assert.equal(normalizeHelpContact("  มานี\n081 234 5678 "), "มานี 081 234 5678");
  assert.equal(normalizeHelpContact("  "), null);
  assert.equal(normalizeHelpContact(7), undefined);
  assert.equal(normalizeHelpContact("x".repeat(HELP_CONTACT_MAX_CHARACTERS + 1)), undefined);
});
