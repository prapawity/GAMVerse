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
  assert.match(start, /class="k-btn is-main"[^>]*>.*Make a new office/);
  assert.equal(start.match(/<button[^>]*>/g)?.length, 2, "one create button and Got it");
  assert.match(start, /Has somebody invited you\? The invitation appears here by itself/);
  assert.doesNotMatch(start, /Press Go in/);
  for (const creation of [null, false]) {
    const disabled = page({ creation });
    assert.match(disabled, /aria-disabled="true".*Make a new office/);
    assert.doesNotMatch(disabled, /Press Make a new office/);
  }
  const filtered = page({ offices: { ...empty, search: "missing" } });
  assert.match(filtered, /value="missing".*No office has this name/);
  assert.doesNotMatch(filtered, /is-main|Has somebody invited/);
  const joined = page({ offices: { ...empty, total: 1, items: [{ id: "g", name: "Garden", role: "user", ownerUsername: "mia" }] } });
  assert.match(joined, /Press Go in.*Go in: Garden/);
});

test("an invitation has the main action, with its office in the accessible name, even when a refresh fails", () => {
  const html = page({
    invites: { ...pending, error: "Connection lost.", page: 2, total: 15 },
    offices: { ...empty, search: "tea" }, error: "This invitation is no longer valid.",
  });
  assert.match(html, /role="alert".*This invitation is no longer valid\./);
  assert.match(html, /Connection lost.*The list below is from before.*Try again.*Garden/);
  assert.match(html, /class="k-btn is-main" aria-label="Accept and enter Garden".*>Accept and enter</);
  assert.match(html, /Page 2 of 2.*value="tea"/);
  assert.equal(html.match(/is-main/g)?.length, 1);
  assert.doesNotMatch(html, /Has somebody invited/);
  assert.match(page({ invites: pending, busy: true }), /aria-label="Accept and enter Garden" aria-disabled="true" aria-busy="true"/);
});

test("the empty lobby and the invitation use the approved Thai words", t => {
  const language = personSettings.shown().language;
  t.after(() => { personSettings.change({ language }); });
  personSettings.change({ language: "th" });
  assert.match(page(), /มีคนเชิญแล้วหรือยัง คำเชิญจะขึ้นที่นี่เอง/);
  assert.doesNotMatch(page(), /กด เข้าออฟฟิศ/);
  assert.match(page({ invites: pending }), /aria-label="รับและเข้าออฟฟิศ Garden".*>รับและเข้าออฟฟิศ</);
});
