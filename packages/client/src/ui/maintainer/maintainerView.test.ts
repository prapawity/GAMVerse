import assert from "node:assert/strict";
import test from "node:test";
import {
  accountWords,
  auditWord,
  countWord,
  featureWord,
  readableDate,
  roleWord,
  serviceTone,
  serviceWord,
  officeCreationReason,
  collectionRange,
  voiceServerText,
  voiceProblemText,
  platformFeaturePresentation,
  buttonAfterQuestion,
} from "./maintainerView";
import { PLATFORM_FEATURE_KEYS } from "../workspace/platformFeatureSwitch";
import { sayer } from "../words/words";

const actions = [
  "password_reset.issued",
  "platform.help_contact_changed",
  "platform.feature_changed",
  "office.created",
  "office.deleted",
  "office.renamed",
  "office_invite.issued",
  "office_member.role_changed",
  "office_member.removed",
  "office_member.joined",
  "office.owner_changed",
  "office.restored",
  "office.version_restored",
  "desk.assigned",
  "account.password_set",
  "account.suspended",
  "account.reactivated",
  "account.role_changed",
  "account.email_cleared",
  "google.linked",
  "google.unlinked",
  "google.signup",
];

test("every produced audit event has a bilingual readable action, while unknown codes remain safe", () => {
  for (const language of ["th", "en"] as const) {
    const say = sayer(language);
    for (const action of actions) {
      assert.notEqual(auditWord(say, action), say("maint.action"), action);
      assert.doesNotMatch(auditWord(say, action), /[._]/);
    }
    assert.equal(auditWord(say, "future.event"), say("maint.action"));
  }
});

test("missing service and count data are unknown rather than healthy or zero", () => {
  const say = sayer("en");
  for (const value of [null, undefined, NaN, -1])
    assert.equal(countWord(value, String, say), say("maint.unknown"));
  assert.equal(countWord(0, String, say), "0");
  assert.equal(serviceTone(null), "unknown");
  assert.equal(serviceTone("unexpected"), "unknown");
  assert.equal(serviceTone("CONNECTED"), "healthy");
  assert.equal(serviceTone("reconnecting"), "warning");
  assert.equal(serviceTone("failed"), "down");
  assert.equal(serviceWord(say, null), say("maint.unknown"));
});

test("invalid and missing activity dates have distinct readable labels", () => {
  const say = sayer("en");
  assert.equal(readableDate(null, String, say), "Never");
  assert.equal(readableDate("invalid", String, say), say("maint.unknown"));
  assert.equal(readableDate(0, String, say), "0");
});

test("account confirmations name the person and preserve Google session warning", () => {
  for (const language of ["th", "en"] as const) {
    const say = sayer(language);
    for (const change of [
      "pause",
      "resume",
      "maintainer",
      "user",
      "google",
      "email",
    ] as const) {
      assert.match(accountWords(say, change, "Manee").question, /Manee/);
      assert.match(accountWords(say, change, "Manee").done, /Manee/);
    }
  }
  assert.match(
    accountWords(sayer("en"), "google", "Manee").question,
    /sessions will be signed out/,
  );
});

test("every platform setting has translated title, states and consequence", () => {
  for (const language of ["th", "en"] as const) {
    const say = sayer(language);
    for (const key of PLATFORM_FEATURE_KEYS) {
      for (const part of ["title", "on", "off", "effect"] as const)
        assert.ok(featureWord(say, key, part).length);
    }
    for (const role of ["owner", "admin", "maintainer", "user"])
      assert.ok(roleWord(say, role).length);
  }
});

test("live list range handles unknown, empty and last partial pages in both languages", () => {
  for (const language of ["th", "en"] as const) {
    const say = sayer(language);
    assert.equal(collectionRange(say, 1, null, false), say("maint.unknown"));
    assert.equal(collectionRange(say, 1, null, true), say("maint.loading"));
    assert.equal(collectionRange(say, 1, 0, false), say("maint.noResults"));
    assert.equal(
      collectionRange(say, 2, 13, true),
      say("maint.range", { from: 13, to: 13, total: 13 }),
    );
  }
});
test("live Google state distinguishes disabled, not configured and unknown", () => {
  const say = sayer("en"),
    features = {
      mapEditing: true,
      propEditing: true,
      officeCreation: true,
      googleConfigured: false,
      googleSignIn: false,
    };
  assert.deepEqual(platformFeaturePresentation(say, features, "googleSignIn"), {
    enabled: false,
    unavailable: true,
    help: say("maint.googleNotReady"),
  });
  assert.equal(
    platformFeaturePresentation(
      say,
      { ...features, googleConfigured: true },
      "googleSignIn",
    ).unavailable,
    false,
  );
  assert.equal(
    platformFeaturePresentation(
      say,
      { ...features, googleSignIn: undefined },
      "googleSignIn",
    ).help,
    say("maint.unknown"),
  );
});
test("live voice messages keep missing counts distinct from zero and preserve outage time", () => {
  const say = sayer("en");
  assert.equal(voiceServerText(say, "ready", null, String), null);
  assert.equal(
    voiceServerText(say, "unavailable", 0, String),
    say("maint.voiceSilentSince", { time: "0" }),
  );
  assert.equal(
    voiceServerText(say, "unavailable", undefined, String),
    say("maint.voiceSilent"),
  );
  assert.equal(voiceProblemText(say, null, String).value, say("maint.unknown"));
  assert.deepEqual(voiceProblemText(say, { people: 0, blocked: 0 }, String), {
    label: say("maint.voice24"),
    value: "0",
    blocked: null,
  });
  assert.equal(
    voiceProblemText(say, { people: 3, blocked: 2 }, String).blocked,
    say("maint.blockedVoice", { count: "2" }),
  );
});
test("live creation availability and question focus exclude unavailable controls", () => {
  const say = sayer("en");
  assert.equal(officeCreationReason(say, true), undefined);
  assert.equal(officeCreationReason(say, false), say("maint.creationOff"));
  assert.equal(officeCreationReason(say, null), say("maint.creationUnknown"));
  const first = { textContent: "first", disabled: false },
    action = { textContent: "action", disabled: false },
    blocked = {
      textContent: "action",
      disabled: false,
      getAttribute: () => "true",
    };
  assert.equal(buttonAfterQuestion([first, action], "action"), action);
  assert.equal(buttonAfterQuestion([first, blocked], "action"), first);
  assert.equal(
    buttonAfterQuestion([{ ...first, disabled: true }], "action"),
    undefined,
  );
});
