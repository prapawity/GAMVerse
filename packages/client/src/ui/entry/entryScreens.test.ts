import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { withDisplayName, withUsername, NO_NAMES, usernameLooksWrong } from "./nameEntry";
import { officeEntryView } from "./officeEntryView";
import { invitationSentence, readInvitationView } from "./invitation";
import { forgottenPasswordText, passwordProblem, readResetLink, whoCanHelp } from "./newPassword";
import { ENTRY_NOTICE_WORDS, goneNotice, type EntryNoticeKind } from "./entryNotice";

Object.assign(globalThis, { React });
const draw = (element: React.ReactElement) => renderToStaticMarkup(element).replaceAll("&#x27;", "'");
const answering = (answer: Response) => ({ fetcher: (async () => answer) as unknown as typeof fetch });

test("one sign-in for everybody, with help for a forgotten password and no second door", async () => {
  const { AuthCard } = await import("../auth/AuthCard");
  const card = (mode: "login" | "register", invitation: string | null = null) => draw(React.createElement(AuthCard, { endpoint: "", mode, onModeChange() {}, invitation, username: "somsri", busy: false, onForgot() {}, onSubmit: async () => null }));
  assert.match(card("login"), /Forgotten password\?/);
  assert.match(card("login"), /value="somsri"/);
  assert.doesNotMatch(card("login"), /maintainer/i);
  assert.match(card("register"), /Your colleagues see this name\. Any language\./);
  assert.match(card("register"), /3 to 24 English letters or numbers, without spaces\./);
  assert.match(card("register"), /At least 8 letters or numbers\./);
  assert.match(card("register"), /noValidate|novalidate/i, "the browser's own messages stay away");
  assert.match(card("login", "มานี invites you to Garden House."), /<strong>มานี invites you to Garden House\.<\/strong>/);
});

test("the sign-in name is suggested from Latin letters until the person writes one", () => {
  const typed = withDisplayName(NO_NAMES, "Somsri Jaidee");
  assert.equal(typed.username, "somsri.jaidee");
  assert.equal(withDisplayName(NO_NAMES, "สมศรี ใจดี").username, "");
  assert.equal(withDisplayName(withUsername(typed, "sj"), "Other Name").username, "sj");
  assert.deepEqual([usernameLooksWrong(NO_NAMES), usernameLooksWrong(withUsername(NO_NAMES, "สมศรี")), usernameLooksWrong(typed)], [false, true, false]);
});

test("every notice says what happened and what to do, stays until it is closed, and can take the focus", async () => {
  const { EntryNoticeBox } = await import("./EntryNoticeBox");
  for (const kind of Object.keys(ENTRY_NOTICE_WORDS) as EntryNoticeKind[]) {
    const html = draw(React.createElement(EntryNoticeBox, { notice: { kind }, onClose() {} }));
    assert.match(html, /role="alert" tabindex="-1"/i, kind);
    assert.ok(html.includes(ENTRY_NOTICE_WORDS[kind][0]) && html.includes(ENTRY_NOTICE_WORDS[kind][1]), kind);
    assert.match(html, />OK<\/button>/);
  }
  assert.match(draw(React.createElement(EntryNoticeBox, { notice: { kind: "notInvited", copy: "Please invite me" }, onClose() {} })), /Please invite me.*Copy the request/);
});

test("somebody who was inside reads that they were removed; a refused first entry keeps the reason of the server", () => {
  assert.deepEqual(goneNotice("deleted", true), { kind: "deleted" });
  assert.deepEqual(goneNotice("access", true, "You were removed."), { kind: "removed" });
  assert.deepEqual(goneNotice("access", false, "Choose a character first."), { kind: "removed", title: "Choose a character first." });
});

test("waiting says when it is slow and has a button after a failure", async () => {
  const { EntryWait } = await import("./EntryWait");
  const wait = (state: Parameters<typeof EntryWait>[0]["state"]) => draw(React.createElement(EntryWait, { label: "Opening your account…", state, onTryNow() {} }));
  assert.doesNotMatch(wait({ phase: "loading", slow: false }), /button|longer/);
  assert.match(wait({ phase: "loading", slow: true }), /takes longer than usual/);
  assert.match(wait({ phase: "trouble", text: "GAMVerse is not answering.", trying: false }), /Trying again by itself\..*<button[^>]*>Try again<\/button>/);
});

test("before the first entry there is a way back after 5 seconds and after every failure, and never an empty text", () => {
  assert.deepEqual(officeEntryView("Garden House", "connecting", null, false), { text: "Opening Garden House…", waiting: true, actions: [] });
  assert.deepEqual(officeEntryView("Garden House", "connecting", null, true).actions, ["lobby"]);
  for (const reason of ["lost", "full", "elsewhere", "left"] as const) {
    const view = officeEntryView("Garden House", "reconnecting", { reason, tries: 0, wasInside: false }, false);
    assert.ok(view.text.length > 10 && view.actions.includes("lobby") && view.actions.length === 2, reason);
  }
});

test("an invitation names the office and the person, and a strange answer is no invitation", async () => {
  assert.equal(invitationSentence({ valid: true, officeName: "Garden House", inviterName: "มานี" }), "มานี invites you to Garden House.");
  assert.equal(invitationSentence({ valid: true, officeName: "Garden House", inviterName: null }), "You are invited to Garden House.");
  const link = { kind: "join", token: "t" } as const;
  assert.deepEqual(await readInvitationView("", link, answering(Response.json({ valid: false }))), { valid: false });
  await assert.rejects(readInvitationView("", link, answering(Response.json({ hello: 1 }))), /Could not look at your invitation/);
});

test("a link for a new password is checked first, and the page for help gives a message to send", async () => {
  assert.deepEqual(await readResetLink("", "t", answering(Response.json({ valid: true, username: "somsri" }))), { username: "somsri" });
  assert.equal(await readResetLink("", "t", answering(Response.json({ valid: false }))), null);
  await assert.rejects(readResetLink("", "t", answering(Response.json({}))), /Could not check this link/);
  assert.match(passwordProblem("short")!, /too short.*at least 8/);
  assert.equal(passwordProblem("long-enough"), null);
  assert.equal(forgottenPasswordText(" somsri "), "I forgot my password for GAMVerse. My sign-in name is somsri. Please make me a link for a new password.");
  assert.doesNotMatch(forgottenPasswordText(""), /sign-in name/);
  assert.equal(whoCanHelp("มานี 081"), "Ask มานี 081.");
  assert.match(whoCanHelp(null), /looks after GAMVerse/);
});
