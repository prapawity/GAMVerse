import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import { personSettings } from "../../settings/browserSettings";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { withDisplayName, withUsername, NO_NAMES, usernameLooksWrong } from "./nameEntry";
import { officeEntryView } from "./officeEntryView";
import { invitationSentence, readInvitationView } from "./invitation";
import { forgottenPasswordText, passwordProblem, readResetLink, signOtherPersonOut, stepToSignIn, whoCanHelp } from "./newPassword";
import { sayer } from "../words/words";
import { ENTRY_NOTICES, noticeAfterLoss, noticeWords } from "./entryNotice";

Object.assign(globalThis, { React });
// These assertions check English copy even on a Thai host. entryLanguage.test covers Thai.
const originalLanguage = personSettings.shown().language;
before(() => personSettings.change({ language: "en" }));
after(() => personSettings.change({ language: originalLanguage }));
const draw = (element: React.ReactElement) => renderToStaticMarkup(element).replaceAll("&#x27;", "'");
const answering = (answer: Response) => ({ fetcher: (async () => answer) as unknown as typeof fetch });

test("one sign-in for everybody, with help for a forgotten password and no second door", async () => {
  const { AuthCard } = await import("../auth/AuthCard");
  const card = (mode: "login" | "register", invitation: string | null = null) => draw(React.createElement(AuthCard, { endpoint: "", mode, onModeChange() {}, invitation, username: "somsri", busy: false, onForgot() {}, onSubmit: async () => null }));
  assert.match(card("login"), /Forgot password/);
  assert.match(card("login"), /Register/);
  assert.match(card("register"), /Sign in/);
  for (const mode of ["login", "register"] as const) {
    const html = card(mode);
    assert.match(html, /<footer[^>]*>created by Prapawity<\/footer>/);
    assert.match(html, /<button[^>]*type="button"[^>]*aria-label="Show password"/);
    assert.match(html, new RegExp(`autoComplete="${mode === "login" ? "current" : "new"}-password"`, "i"));
    assert.equal(html.match(/type="submit"/g)?.length, 1);
  }
  assert.match(card("login"), /value="somsri"/);
  assert.doesNotMatch(card("login"), /maintainer/i);
  const registration = card("register");
  assert.match(registration, /Display name/);
  assert.equal(registration.match(/class="k-help"/g)?.length, 2);
  assert.match(registration, /3–24 characters using a–z, 0–9 or \. _ -/);
  assert.match(card("register"), /At least 8 characters\./);
  assert.match(card("register"), /novalidate/i, "the browser's own messages stay away");
  assert.match(card("login", "มานี invites you to Garden House."), /<strong>มานี invites you to Garden House\.<\/strong>/);
});

test("the compact username hint expands to the full rule for invalid input", async () => {
  const { NameFields } = await import("./NameFields");
  const fields = (username: string) => draw(React.createElement(NameFields, {
    compact: true, entry: withUsername(NO_NAMES, username), onChange() {},
  }));
  const rule = sayer("en")("who.signInNameRule");
  assert.ok(!fields("somsri").includes(rule));
  assert.ok(fields("two words").includes(rule));
  assert.match(fields("two words"), /aria-invalid="true"/);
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
  for (const kind of ENTRY_NOTICES) {
    const [what, next] = noticeWords(sayer("en"), kind);
    const html = draw(React.createElement(EntryNoticeBox, { notice: { kind }, onClose() {} }));
    assert.match(html, /role="alert" tabindex="-1"/i, kind);
    assert.ok(html.includes(what) && html.includes(next), kind);
    assert.match(html, />OK<.*<\/button>/);
  }
  assert.match(draw(React.createElement(EntryNoticeBox, { notice: { kind: "notInvited", copy: "Please invite me" }, onClose() {} })), /Please invite me.*Copy the message/);
});

test("somebody who was inside reads that they were removed; a refused first entry keeps the reason of the server", () => {
  assert.deepEqual(noticeAfterLoss("deleted", true), { kind: "deleted" });
  assert.deepEqual(noticeAfterLoss("access", true, "You were removed."), { kind: "removed" });
  assert.deepEqual(noticeAfterLoss("access", false, "Choose a character first."), { kind: "removed", title: "Choose a character first." });
  assert.deepEqual(noticeAfterLoss("signIn", true), { kind: "signedOut" });
  for (const stays of ["lost", "full", "elsewhere", "left"] as const) assert.equal(noticeAfterLoss(stays, true), null, stays);
});

test("waiting says when it is slow and has a button after a failure", async () => {
  const { EntryWait } = await import("./EntryWait");
  const wait = (state: Parameters<typeof EntryWait>[0]["state"]) => draw(React.createElement(EntryWait, { label: "Opening your account…", state, onTryNow() {} }));
  assert.doesNotMatch(wait({ phase: "loading", slow: false }), /button|longer/);
  assert.match(wait({ phase: "loading", slow: true }), /takes longer than usual/);
  assert.match(wait({ phase: "trouble", text: "GAMVerse is not answering.", trying: false }), /Trying again by itself\..*<button[^>]*>.*Try again.*<\/button>/);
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
  const { InvitationAnswer } = await import("./InvitationGate");
  const page = (invitation: Parameters<typeof InvitationAnswer>[0]["invitation"]) => draw(React.createElement(InvitationAnswer, { invitation, onSignIn() {}, children: (sentence: string) => React.createElement("form", null, sentence) }));
  assert.match(page({ valid: true, officeName: "Garden House", inviterName: null }), /<form>You are invited to Garden House\.<\/form>/);
  assert.doesNotMatch(page({ valid: false }), /<form/);
  assert.match(page({ valid: false }), /no longer works.*Ask the person who invited you.*<button[^>]*>.*Sign in.*<\/button>/);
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
  assert.match(passwordProblem("x".repeat(129))!, /too long.*at most 128/);
  assert.equal(forgottenPasswordText(" somsri "), "I forgot my password for GAMVerse. My sign-in name is somsri. Please make me a link for a new password.");
  assert.doesNotMatch(forgottenPasswordText(""), /sign-in name/);
  assert.equal(whoCanHelp("มานี 081"), "Ask มานี 081.");
  assert.match(whoCanHelp(null), /looks after GAMVerse/);
  const { ForgotPasswordPage } = await import("./ForgotPasswordPage");
  const help = draw(React.createElement(ForgotPasswordPage, { endpoint: "", username: "", onBack() {} }));
  assert.doesNotMatch(help, /who invited you|You get a link/);
  assert.match(help, /Only a system maintainer can make a password reset link/);
  assert.doesNotMatch(sayer("th")("pass.askSomebody"), /เชิญ/);
  assert.match(sayer("th")("pass.how"), /เฉพาะผู้ดูแลระบบ/);
});

test("a page under its cover cannot be operated, and is free again without it", async () => {
  const { CoveredPage } = await import("./CoveredPage");
  const page = (cover: React.ReactNode) => draw(React.createElement(CoveredPage, { cover, className: "lobby-shell", children: "Create office" }));
  assert.equal(page(React.createElement("i", null, "wait")), '<main inert="" class="lobby-shell">Create office</main><i>wait</i>');
  assert.equal(page(false), '<main class="lobby-shell">Create office</main>');
});

test("after a reset the sign-in form opens only when nobody else is signed in in this browser", async () => {
  const here = (answer: Response) => stepToSignIn("", "gil", answering(answer));
  assert.deepEqual(await here(Response.json({ error: "x" }, { status: 401 })), { step: "signIn" });
  assert.deepEqual(await here(Response.json({ user: { username: "gil" } })), { step: "signIn" });
  assert.deepEqual(await here(Response.json({ user: { username: "ann" } })), { step: "otherPerson", username: "ann" });
  assert.match(JSON.stringify(await here(new Response("<html>", { status: 502 }))), /"problem".*not answering/);
  assert.deepEqual(await signOtherPersonOut("", answering(new Response(null, { status: 204 }))), { step: "signIn" });
  assert.match(JSON.stringify(await signOtherPersonOut("", answering(new Response("", { status: 500 })))), /"problem".*Could not sign the other person out/);
});

test("the pages behind a link for a new password say how it ended and what to press", async () => {
  const { DeadResetLink, PasswordSaved } = await import("./PasswordResetPage"), { PasswordChanged } = await import("./PasswordChanged");
  assert.match(draw(React.createElement(DeadResetLink, { onForgot() {}, onSignIn() {} })), /no longer works.*Ask for a new link.*Sign in/);
  const saved = (first?: Parameters<typeof PasswordSaved>[0]["first"]) => draw(React.createElement(PasswordSaved, { endpoint: "", username: "gil", first, onSignIn() {}, onStay() {} }));
  assert.match(saved(), /Your new password is saved.*>Sign in<.*<\/button>/);
  assert.match(saved({ step: "otherPerson", username: "ann" }), /ann is still signed in in this browser\..*Sign ann out and go on<.*Stay signed in as ann</);
  assert.match(saved({ step: "problem", text: "GAMVerse is not answering." }), /role="alert">.*GAMVerse is not answering\..*>Sign in</);
  assert.match(draw(React.createElement(PasswordChanged, { onClose() {} })), /role="status">Your new password is saved\. Your other devices.*>Done</);
});

test("after a question the keyboard goes on at the button that asked, or at the one that took its place", async () => {
  const { buttonAfterQuestion } = await import("../maintainer/maintainerView");
  const role = { textContent: "Take these rights away", disabled: false }, pause = { textContent: "Pause account", disabled: false }, resume = { textContent: "End the pause", disabled: false };
  assert.equal(buttonAfterQuestion([role, pause], "Pause account"), pause);
  assert.equal(buttonAfterQuestion([role, resume], "Pause account"), role);
  assert.equal(buttonAfterQuestion([{ ...pause, disabled: true }, resume], "Pause account"), resume);
  assert.equal(buttonAfterQuestion([], "Pause account"), undefined);
});

test("the settings do not speak of 'this page' where they mean the way in", async () => {
  const { SettingsWindow } = await import("../settings/SettingsWindow"), nothing = () => {}, onOff = { on: false, change: nothing };
  const devices = { camera: "", mic: "", speaker: "", background: "off", lessNoise: true, noiseFallback: false, micOn: false, micInUse: () => null, onDevice: async () => {}, onBackground: async () => {}, onLessNoise: nothing } as const;
  const html = draw(React.createElement(SettingsWindow, { part: "screen", onPart: nothing, idle: onOff, power: onOff, skipWayIn: onOff, devices, account: null, onClose: nothing }));
  assert.match(html, /Go straight into the office, without the page that tries mic and camera/);
  assert.doesNotMatch(html, /Without this page/);
});

test("the first figure page says why it cannot go on, until a figure is chosen", async () => {
  const { FirstFigure } = await import("../characters/FirstFigure"), { KENNEY_CHARACTER_IDS } = await import("@gammyverse/shared"), id = KENNEY_CHARACTER_IDS[0]!;
  const page = (chosen: typeof id | null) => draw(React.createElement(FirstFigure, { endpoint: "", shown: id, chosen, busy: false, error: null, maintainer: false, onChoose() {}, onGoOn() {} }));
  assert.match(page(null), /aria-disabled="true"[^>]*>.*Choose a figure first/);
  assert.doesNotMatch(page(id), /Choose a figure first/);
});

test("the switch of the way in stands before the devices, where nobody has to scroll for it", async () => {
  const { WayIn } = await import("./WayIn"), nothing = () => {};
  const devices = { camera: "", mic: "", speaker: "", background: "off", lessNoise: true, noiseFallback: false, micOn: false, micInUse: () => null, onDevice: async () => {}, onBackground: async () => {}, onLessNoise: nothing } as const;
  const html = draw(React.createElement(WayIn, { office: "Garden House", devices, skip: false, busy: false, error: null, onSkip: nothing, onBack: nothing, onGo: nothing }));
  assert.ok(html.indexOf("Go in at once next time") < html.indexOf("e-check"));
  assert.doesNotMatch(html, /f-meter/, "no meter before the mic is open");
});

test("the line to an office can be tried on the way in and in the settings, and only when there is an office", async () => {
  const { WayIn } = await import("./WayIn"), { SettingsWindow } = await import("../settings/SettingsWindow"), nothing = () => {}, off = { on: false, change: nothing };
  const devices = { camera: "", mic: "", speaker: "", background: "off", lessNoise: true, noiseFallback: false, micOn: false, micInUse: () => null, onDevice: async () => {}, onBackground: async () => {}, onLessNoise: nothing } as const, line = { place: { endpoint: "", officeId: "o" }, inTalk: false };
  const wayIn = (given: object) => draw(React.createElement(WayIn, { office: "Garden House", devices: { ...devices, ...given }, skip: false, busy: false, error: null, onSkip: nothing, onBack: nothing, onGo: nothing }));
  const settings = draw(React.createElement(SettingsWindow, { part: "sound", onPart: nothing, idle: off, power: off, skipWayIn: off, devices: { ...devices, line }, account: null, onClose: nothing }));
  assert.match(wayIn({ line }), /<button.*Test my connection/);
  assert.match(settings, /<button.*Test my connection/);
  assert.doesNotMatch(wayIn({}), /Test my connection/);
});

test("a sign-in that ended by itself does not sound like signing out", () => {
  for (const key of ["plain.signedOut", "notice.signedOut.what", "ended.text"] as const) assert.doesNotMatch(sayer("th")(key), /คุณออกจากระบบแล้ว/, key);
});

test("a blocked mic and a blocked camera are both told, with the way to allow them and a button to check again", async () => {
  const { DeviceProblems } = await import("../settings/DeviceProblems"), page = (mic: "blocked" | null, camera: "blocked" | "missing" | null) => draw(React.createElement(DeviceProblems, { faults: { mic, camera }, tries: 1, onAgain() {} }));
  assert.match(page("blocked", "blocked"), /does not allow the mic.*does not allow the camera.*Press the lock beside the web address.*<button.*Check again/);
  assert.doesNotMatch(page("blocked", null), /does not allow the camera/);
  assert.doesNotMatch(page(null, "missing"), /Press the lock/);
});


test("the reset-page logout notifies siblings only after a successful server answer", async () => {
  let notices = 0; const notify = () => { notices++; };
  assert.deepEqual(await signOtherPersonOut("", answering(new Response(null, { status: 204 })), notify), { step: "signIn" });
  assert.equal(notices, 1);
  await signOtherPersonOut("", answering(new Response(null, { status: 500 })), notify); assert.equal(notices, 1);
});
