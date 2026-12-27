import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { personSettings } from "../../settings/browserSettings";
import { ENTRY_NOTICES } from "./entryNotice";

Object.assign(globalThis, { React });
const language = personSettings.shown().language, nothing = () => {};
before(() => personSettings.change({ language: "th" }));
after(() => personSettings.change({ language }));

/** Names that are the same in every language, and the languages by their own names. */
const NAMES = /created by Prapawity|GAMVerse|GAM|Verse|Google|Wi-Fi|English|Language|GLB|somsri|manee/g;
/** What a person reads or hears: the texts between the tags and the ones for screen readers. */
const words = (element: React.ReactElement) => {
  const html = renderToStaticMarkup(element);
  return [html.replace(/<[^>]*>/g, "\n"), ...[...html.matchAll(/(?:aria-label|title|placeholder|alt)="([^"]*)"/g)].map((found) => found[1])].join("\n").replace(NAMES, "");
};
const inThai = (name: string, element: React.ReactElement) => {
  const said = words(element);
  assert.match(said, /[\u0e01-\u0e5b]/, `${name} says something`);
  assert.doesNotMatch(said, /[A-Za-z]{2,}/, `${name} has English words in the Thai screen`);
};

test("every page before the office speaks Thai when the person does", async () => {
  const { EntryPage } = await import("./EntryPage"), { AuthCard } = await import("../auth/AuthCard"), { ForgotPasswordPage } = await import("./ForgotPasswordPage"), { InvitationAnswer } = await import("./InvitationGate");
  const { DeadResetLink, PasswordSaved } = await import("./PasswordResetPage"), { EntryNoticeBox } = await import("./EntryNoticeBox"), { EntryWait } = await import("./EntryWait"), { OfficeEntryWait } = await import("./OfficeEntryWait");
  const card = (mode: "login" | "register") => React.createElement(AuthCard, { endpoint: "", mode, onModeChange: nothing, invitation: null, username: "somsri", busy: false, onForgot: nothing, onSubmit: async () => null });
  inThai("sign in", React.createElement(EntryPage, null, card("login")));
  inThai("register", card("register"));
  assert.match(words(card("register")), /ลงทะเบียน[\s\S]*ชื่อที่แสดง[\s\S]*มีบัญชีแล้ว/);
  inThai("forgotten password", React.createElement(ForgotPasswordPage, { endpoint: "", username: "somsri", onBack: nothing }));
  inThai("dead invitation", React.createElement(InvitationAnswer, { invitation: { valid: false }, onSignIn: nothing, children: () => null }));
  inThai("dead link", React.createElement(DeadResetLink, { onForgot: nothing, onSignIn: nothing }));
  inThai("password saved", React.createElement(PasswordSaved, { endpoint: "", username: "somsri", first: { step: "otherPerson", username: "manee" }, onSignIn: nothing, onStay: nothing }));
  for (const kind of ENTRY_NOTICES) inThai(kind, React.createElement(EntryNoticeBox, { notice: { kind, copy: kind === "notInvited" ? "somsri" : undefined }, onClose: nothing }));
  inThai("waiting", React.createElement(EntryWait, { label: "รอ", state: { phase: "trouble", text: "", trying: false }, onTryNow: nothing }));
  for (const reason of ["lost", "full", "elsewhere", "left"] as const) for (const wasInside of [true, false]) for (const tries of [0, 5])
    inThai(`${reason} ${wasInside}`, React.createElement(OfficeEntryWait, { name: "ออฟฟิศ", status: "reconnecting", problem: { reason, tries, wasInside }, onAction: nothing }));
});

test("the pages after the sign-in speak Thai too", async () => {
  const { WayIn } = await import("./WayIn"), { LobbyGuide } = await import("../lobby/LobbyGuide"), { AccountDialog } = await import("../lobby/AccountDialog"), { SettingsWindow } = await import("../settings/SettingsWindow");
  const { ProfileDialog } = await import("../workspace/ProfileDialog"), { SignOutDialog } = await import("../workspace/SignOutDialog"), { CreateOfficeDialog } = await import("../workspace/CreateOfficeDialog"), { PasswordDialog } = await import("./PasswordDialog");
  const { defaultOfficeTeamName } = await import("../workspace/teamNames");
  const devices = { camera: "", mic: "", speaker: "", background: "off", lessNoise: true, noiseFallback: true, micOn: false, micInUse: () => null, onDevice: async () => {}, onBackground: async () => {}, onLessNoise: nothing } as const, onOff = { on: true, change: nothing };
  inThai("way in", React.createElement(WayIn, { office: "บ้านสวน", devices, skip: false, busy: false, error: null, onSkip: nothing, onBack: nothing, onGo: nothing }));
  inThai("guide", React.createElement(LobbyGuide, { canEnter: true, canCreate: true, onClose: nothing }));
  inThai("account", React.createElement(AccountDialog, { name: "สมศรี", username: "somsri", maintainer: true, install: { canInstall: true, installed: false, promptInstall: async () => {} }, password: true, onName: nothing, onPassword: nothing, onSettings: nothing, onSignOut: nothing, onClose: nothing }));
  for (const part of ["screen", "sound", "permissions", "account"] as const) inThai(`settings ${part}`, React.createElement(SettingsWindow, { part, onPart: nothing, idle: onOff, power: onOff, skipWayIn: onOff, devices, account: null, onClose: nothing }));
  inThai("name", React.createElement(ProfileDialog, { endpoint: "", username: "somsri", nickname: null, onSaved: nothing, onClose: nothing }));
  inThai("password", React.createElement(PasswordDialog, { endpoint: "", username: "somsri", onChanged: nothing, onClose: nothing }));
  inThai("sign out", React.createElement(SignOutDialog, { state: { open: true, pending: false, error: null }, onCancel: nothing, onConfirm: nothing }));
  const teamNames = Array.from({ length: 8 }, (_, index) => defaultOfficeTeamName(index));
  for (const totalPeople of [20, 4000, Number.NaN]) inThai("new office", React.createElement(CreateOfficeDialog, { name: "", totalPeople, teamCount: 8, teamNames, teamNamesValid: false, peoplePerTeam: 3, inputsValid: totalPeople === 20, mapKind: "village", busy: false, error: null, creationEnabled: false,
    onNameChange: nothing, onTotalPeopleChange: nothing, onTeamCountChange: nothing, onTeamNameChange: nothing, onMapKindChange: nothing, onSubmit: nothing, onClose: nothing }));
});
