import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { personSettings } from "../../settings/browserSettings";
import { plainWords } from "../words/words";
import { LobbyPage } from "./OfficeLobby";

Object.assign(globalThis, { React });
const nothing = () => {};
const empty = {
  known: true, total: 0, items: [], loading: false, error: null, retry: nothing,
  search: "", setSearch: nothing, page: 1, setPage: nothing,
};
const pending = {
  ...empty, total: 1, items: [{ id: "88", officeId: "g", officeName: "Garden", role: "user" as const, inviter: "mia", expiresAt: "" }],
};
const page = (changes: Partial<React.ComponentProps<typeof LobbyPage>> = {}) =>
  plainWords(renderToStaticMarkup(React.createElement(LobbyPage, {
    endpoint: "", username: "joy", officesRevision: [], invitesRevision: [], guide: true, creation: true,
    onGuideClosed: nothing, onCreate: nothing, onManage: nothing, onShareOffice: nothing, onOfficesChanged: nothing,
    onEnter: nothing, onAccept: nothing, busy: false, error: null, offices: empty, invites: empty, ...changes,
  })));

test("only an empty lobby promotes creation and the guide suggests only possible actions", () => {
  const start = page();
  assert.match(page({guide: false}), /<details class="guide-intro">/);
  assert.match(start, /class="k-btn is-main"[^>]*>.*Create office/);
  assert.equal(start.match(/<button[^>]*>/g)?.length, 2, "one create button and Got it");
  assert.match(start, /Invitations will appear here/);
  assert.doesNotMatch(start, /Select an office to enter/);
  for (const creation of [null, false]) {
    const disabled = page({ creation });
    assert.match(disabled, /aria-disabled="true".*Create office/);
    assert.doesNotMatch(disabled, /Create an office to invite members/);
  }
  const filtered = page({ offices: { ...empty, search: "missing" } });
  assert.match(filtered, /value="missing".*No offices found/);
  assert.doesNotMatch(filtered, /is-main|Invitations will appear here/);
  const joined = page({ offices: { ...empty, total: 1, items: [{ id: "g", name: "Garden", role: "user", ownerUsername: "mia" }] } });
  assert.match(joined, /Select an office to enter.*Enter office Garden/);
});

test("an invitation has the main action, with its office in the accessible name, even when a refresh fails", () => {
  const html = page({
    invites: { ...pending, error: "Connection lost.", page: 2, total: 15 },
    offices: { ...empty, search: "tea" }, error: "This invitation is no longer valid.",
  });
  assert.match(html, /role="alert".*This invitation is no longer valid\./);
  assert.match(html, /Connection lost.*Showing the last loaded list.*Try again.*Garden/);
  assert.match(html, /class="k-btn is-main" aria-label="Accept and enter Garden".*>Accept and enter</);
  assert.match(html, /Page 2 of 2.*value="tea"/);
  assert.equal(html.match(/is-main/g)?.length, 1);
  assert.doesNotMatch(html, /Invitations will appear here/);
  assert.match(page({ invites: pending, busy: true }), /aria-label="Accept and enter Garden" aria-disabled="true" aria-busy="true"/);
});

test("the empty lobby and the invitation use the approved Thai words", t => {
  const language = personSettings.shown().language;
  t.after(() => { personSettings.change({ language }); });
  personSettings.change({ language: "th" });
  assert.match(page(), /คำเชิญจะแสดงที่นี่/);
  assert.doesNotMatch(page(), /กด เข้าออฟฟิศ/);
  assert.match(page({ invites: pending }), /aria-label="รับและเข้าออฟฟิศ Garden".*>รับและเข้าออฟฟิศ</);
});

test("office cards retain named entry and provide office-specific icon actions only to managers", () => {
  const office = { id: "garden", name: "Garden", role: "owner" as const, ownerUsername: "joy" };
  const collection = { ...empty, total: 1, items: [office] };
  const html = page({ offices: collection });
  assert.match(html, /class="office-lobby-count"[^>]*>1</);
  assert.match(html, /class="office-lobby-cards"/);
  assert.match(html, /aria-label="Enter office Garden"/);
  for (const label of ["Invite members · Garden", "Manage office · Garden"]) {
    const button = [...html.matchAll(/<button([^>]*)>(.*?)<\/button>/g)].find((match) => match[1]!.includes(`aria-label="${label}"`));
    assert.ok(button, label);
    assert.match(button[2]!, /<svg/);
    assert.doesNotMatch(button[2]!, /k-words/);
    const busy = page({ offices: collection, busy: true });
    assert.ok([...busy.matchAll(/<button([^>]*)>/g)].some((match) => match[1]!.includes(`aria-label="${label}"`) && match[1]!.includes('aria-disabled="true"') && match[1]!.includes('aria-busy="true"')));
  }
  const member = page({ offices: { ...collection, items: [{ ...office, role: "user" }] } });
  assert.doesNotMatch(member, /aria-label="(?:Invite members|Manage office) · Garden"/);
  assert.match(member, /aria-label="Enter office Garden"/);
});

test("the ordinary lobby explains invitation roles and groups search with creation", () => {
  const html = page({ invites: pending, offices: { ...empty, total: 7 } });
  assert.match(html, /Invited by mia as Member/);
  assert.match(html, /office-lobby-search.*Create office/s);
  assert.doesNotMatch(html, /mw-nav|maintainer-workspace/);
});
