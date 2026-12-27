import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { personSettings } from "../../settings/browserSettings";
import {
  isSectionClick,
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
import { plainWords, sayer } from "../words/words";

test("maintainer navigation has one link per section and one current destination", async (t) => {
  Object.assign(globalThis, { React });
  const language = personSettings.shown().language;
  t.after(() => personSettings.change({ language }));
  personSettings.change({ language: "en" });
  const { MaintainerWorkspaceNav } = await import("../MaintainerWorkspaceNav");
  for (const section of ["overview", "offices", "platform", "diagnostics"] as const) {
    const html = renderToStaticMarkup(React.createElement(MaintainerWorkspaceNav, { section, onNavigate() {} }));
    const links = [...html.matchAll(/<a\b([^>]*)>/g)];
    assert.equal(links.length, 4, section);
    assert.equal(links.filter((link) => link[1]!.includes('aria-current="page"')).length, 1);
    assert.equal([...html.matchAll(/href="\/maintainer\/offices"/g)].length, 1);
    assert.doesNotMatch(html, /<p>/, "navigation keeps destinations and the page title concise");
  }
});

test("compact office rows preserve role gates, full identity and busy icon actions", async (t) => {
  Object.assign(globalThis, { React });
  const language = personSettings.shown().language;
  t.after(() => personSettings.change({ language }));
  personSettings.change({ language: "en" });
  const { MaintainerOfficeRow } = await import("./MaintainerOfficeRow");
  const office = { id: "office-unique-full-id", name: "Garden", ownerUsername: "joy", role: "owner" as const };
  const nothing = () => {};
  for (const role of ["owner", "admin", "maintainer", "user"] as const) {
    const html = renderToStaticMarkup(React.createElement(MaintainerOfficeRow, { office: { ...office, role }, busy: true, onEnter: nothing, onManage: nothing, onShareOffice: nothing }));
    assert.match(html, /aria-label="Enter office Garden"/);
    assert.match(html, /aria-label="Copy ID office-unique-full-id"/);
    for (const word of ["Invite members · Garden", "Manage office · Garden"]) {
      const action = [...html.matchAll(/<button([^>]*)>(.*?)<\/button>/g)].find((match) => match[1]!.includes(`aria-label="${word}"`));
      assert.equal(Boolean(action), role !== "user");
      if (action) { assert.match(action[1]!, /aria-disabled="true"/); assert.doesNotMatch(action[2]!, /k-words/); }
    }
  }
});

test("directory pagination keeps range, hides single-page controls and names icon-only navigation", async (t) => {
  Object.assign(globalThis, { React });
  const language = personSettings.shown().language;
  t.after(() => personSettings.change({ language }));
  personSettings.change({ language: "en" });
  const { LobbyCollectionPagination } = await import("../lobby/LobbyCollectionControls");
  const props = { label: "Offices", page: 1, setPage() {}, total: 3, loading: false };
  const single = renderToStaticMarkup(React.createElement(LobbyCollectionPagination, props));
  assert.doesNotMatch(single, /<button/);
  assert.match(single, /1–3/);
  const multiple = renderToStaticMarkup(React.createElement(LobbyCollectionPagination, { ...props, total: 30 }));
  for (const word of ["Previous", "Next"]) {
    const button = [...multiple.matchAll(/<button([^>]*)>(.*?)<\/button>/g)].find(match => match[1]!.includes(`aria-label="${word}"`));
    assert.ok(button);
    assert.doesNotMatch(button[2]!, /k-words/);
    if (word === "Previous") assert.match(button[1]!, /aria-disabled="true"/);
  }
});

test("audit filter keeps labelled fields and names its icon action in both languages", async (t) => {
  Object.assign(globalThis, { React });
  const language = personSettings.shown().language;
  t.after(() => personSettings.change({ language }));
  const { AuditFilters } = await import("./AuditFilters");
  for (const language of ["th", "en"] as const) {
    personSettings.change({ language });
    const say = sayer(language);
    const html = renderToStaticMarkup(React.createElement(AuditFilters, { action: "office.deleted", target: "garden", applied: { action: "", targetId: "" }, busy: false, onAction() {}, onTarget() {}, onApply() {}, onClear() {} }));
    const filter = [...html.matchAll(/<button([^>]*)>(.*?)<\/button>/g)].find(match => match[1]!.includes(`aria-label="${say("maint.applyAuditFilters")}"`));
    assert.ok(filter);
    assert.doesNotMatch(filter[2]!, /k-words/);
    for (const label of ["maint.action", "maint.targetExact"] as const) assert.ok(html.includes(say(label)));
    assert.match(filter[1]!, /type="submit"/);
    assert.ok(html.includes(`aria-label="${say("maint.clearAuditFilters")}"`));
    assert.match(html, /value="office.deleted"/);
    assert.match(html, /<details class="mw-audit-filters">/);
    assert.match(html, /<select/);
    const unchanged = renderToStaticMarkup(React.createElement(AuditFilters, { action: "office.deleted", target: "garden", applied: { action: "office.deleted", targetId: "garden" }, busy: false, onAction() {}, onTarget() {}, onApply() {}, onClear() {} }));
    assert.match(unchanged, /class="mw-audit-filter-summary" role="status"/);
    const apply = [...unchanged.matchAll(/<button([^>]*)>/g)].find(match => match[1]!.includes(`aria-label="${say("maint.applyAuditFilters")}"`));
    assert.match(apply![1]!, /aria-disabled="true"/);
  }
});

test("audit filter encodes exact server filters and ignores unchanged whitespace", async () => {
  const { auditFilterQuery, auditFilterChanged } = await import("./auditFilter");
  const filters = { action: "office.deleted", targetId: "garden & friends" };
  const query = new URLSearchParams(auditFilterQuery({ action: " office.deleted ", targetId: " garden & friends " }));
  assert.equal(query.get("action"), "office.deleted");
  assert.equal(query.get("targetId"), "garden & friends");
  assert.equal(auditFilterChanged({ action: " office.deleted ", targetId: " garden & friends " }, filters), false);
  assert.equal(auditFilterChanged({ action: "account.suspended", targetId: filters.targetId }, filters), true);
  assert.equal(auditFilterQuery({ action: "", targetId: "" }), "");
});

test("dashboard preserves metric units, partial errors and outage evidence without inventing zeroes", async (t) => {
  Object.assign(globalThis, { React });
  const language = personSettings.shown().language;
  t.after(() => personSettings.change({ language }));
  personSettings.change({ language: "en" });
  const { DashboardOverview } = await import("./DashboardOverview");
  const html = plainWords(renderToStaticMarkup(React.createElement(DashboardOverview, { overview: {
    counts: { accounts: 21, suspendedAccounts: 2, offices: 8, activeOffices: 5, officeActivity24h: 19 },
    services: { api: { status: "ok" }, database: { status: "ok" }, realtime: { status: "ready", activeParticipants: 37, activeRooms: 6 }, voice: { status: "unavailable", silentSinceMs: Date.parse("2026-01-01T10:00:00Z") } },
    voiceProblems: { people: 3, blocked: 2 }, recentErrors: { count: 4, windowMinutes: 60, complete: false },
  } })));
  assert.equal([...html.matchAll(/class="mw-dashboard-metric"/g)].length, 4);
  for (const value of ["21", "8", "5", "37"]) assert.match(html, new RegExp(`class="mw-dashboard-value">${value}<`));
  for (const evidence of ["Connections", "Suspended accounts 2", "Active rooms 6", "Office changes · 24 hours", "Network blocked 2 people", "Server errors · 60 minutes", "Partial data · 4", "Voice service unavailable since"]) assert.ok(html.includes(evidence), evidence);
  const unknown = renderToStaticMarkup(React.createElement(DashboardOverview, { overview: {} }));
  assert.equal([...unknown.matchAll(/class="mw-dashboard-value is-unknown"/g)].length, 4);
  assert.doesNotMatch(unknown, /class="mw-dashboard-value">0</);
  assert.equal([...unknown.matchAll(/data-tone="unknown"/g)].length, 4);
});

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
    /All active sign-ins will end/,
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

test("only ordinary maintainer link activations use in-app navigation", () => {
  const click = { button: 0, defaultPrevented: false, shiftKey: false, altKey: false, ctrlKey: false, metaKey: false };
  assert.ok(isSectionClick(click));
  for (const key of ["shiftKey", "altKey", "ctrlKey", "metaKey", "defaultPrevented"])
    assert.equal(isSectionClick({ ...click, [key]: true }), false);
  assert.equal(isSectionClick({ ...click, button: 1 }), false);
});
