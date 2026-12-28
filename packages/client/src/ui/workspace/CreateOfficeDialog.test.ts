import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { personSettings } from "../../settings/browserSettings";
import { plainWords, sayer } from "../words/words";
import { minimumTeamCount, officeCreationCounts, teamPeopleLimit, type NewOfficeMapKind } from "./newOfficeMap";
import type { CreateOfficeDialogProps } from "./CreateOfficeDialog";
import { useOfficeCreationDraft } from "./useOfficeCreationDraft";

Object.assign(globalThis, { React });
const { CreateOfficeDialog } = await import("./CreateOfficeDialog");
const empty = () => {};
const inputs = (kind: NewOfficeMapKind, people: number, teams: number): CreateOfficeDialogProps => {
  const counts = officeCreationCounts(people, teams, kind);
  return {
    name: "Team office", totalPeople: people, teamCount: counts.teams, teamNames: ["Division"], teamNamesValid: true,
    peoplePerTeam: counts.desks, inputsValid: counts.valid, mapKind: kind, busy: false, error: null, creationEnabled: true,
    onNameChange: empty, onTotalPeopleChange: empty, onTeamCountChange: empty, onTeamNameChange: empty,
    onMapKindChange: empty, onChooseTenTeams: empty, onSubmit: empty, onClose: empty,
  };
};

test("a new office opens with ten teams of fourteen and shows the village preview before generation", () => {
  function StartingDialog() {
    const { kind, people, teams, desks, valid, names, namesValid, paired, preview } = useOfficeCreationDraft(true);
    assert.deepEqual({ kind, people, teams, desks, valid }, { kind: "village", people: 140, teams: 10, desks: 14, valid: true });
    assert.equal(preview.layout, null, "the first render does not wait for map generation");
    return React.createElement(CreateOfficeDialog, {
      ...inputs(kind, people, teams), teamNames: names, teamNamesValid: namesValid,
      peoplePerTeam: desks, inputsValid: valid, preview: paired ? preview : undefined,
    });
  }
  const html = renderToStaticMarkup(React.createElement(StartingDialog));
  assert.match(html, /office-layout-preview/);
});

test("each map kind renders its current limit and the actual minimum in both languages", () => {
  const previous = personSettings.shown().language;
  try {
    for (const language of ["en", "th"] as const) {
      personSettings.change({ language });
      const say = sayer(language);
      for (const kind of ["village", "campus", "campus-empty"] as const) {
        const html = renderToStaticMarkup(React.createElement(CreateOfficeDialog, inputs(kind, 100, 1)));
        assert.ok(html.includes(say("create.tooFewTeams", { people: 100, teams: minimumTeamCount(100, kind), most: teamPeopleLimit(kind) })));
        assert.ok(html.includes(say("create.takeTeams", { teams: 7 })), "the recovery action retains the existing suggestion");
        assert.match(html, /<footer><button[^>]*aria-disabled="true"/);
        assert.ok(html.includes(say("create.villageHelp", { most: 30 })));
        assert.ok(html.includes(say("create.campusHelp", { most: 16 })));
        assert.ok(html.includes(say("create.emptyHelp", { most: 16 })));
      }
    }
  } finally {
    personSettings.change({ language: previous });
  }
});

test("a village size stays entered when a campus choice needs more teams", () => {
  const village = renderToStaticMarkup(React.createElement(CreateOfficeDialog, inputs("village", 30, 1)));
  assert.ok(village.includes(sayer("en")("create.fits", { teams: 1, desks: 30 })));
  for (const kind of ["campus", "campus-empty"] as const) {
    const html = renderToStaticMarkup(React.createElement(CreateOfficeDialog, inputs(kind, 30, 1)));
    assert.ok(html.includes(sayer("en")("create.tooFewTeams", { people: 30, teams: 2, most: 16 })));
    assert.match(html, /value="Division"/);
    assert.match(html, /value="1"/);
    assert.ok(!html.includes("office-layout-map"));
  }
});

test("the minimum capacity explains fourteen desks for a small member count in both languages", () => {
  const previous = personSettings.shown().language;
  try {
    for (const language of ["en", "th"] as const) {
      personSettings.change({ language });
      for (const kind of ["village", "campus", "campus-empty"] as const) {
        const html = plainWords(renderToStaticMarkup(React.createElement(CreateOfficeDialog, inputs(kind, 20, 10))));
        assert.ok(html.includes(language === "th"
          ? kind === "campus-empty" ? "ทุกทีมมีพื้นที่สำหรับโต๊ะอย่างน้อย 14 โต๊ะ และที่นั่งประชุมอย่างน้อย 14 ที่" : "ทุกทีมมีโต๊ะอย่างน้อย 14 โต๊ะ และที่นั่งประชุมอย่างน้อย 14 ที่"
          : kind === "campus-empty" ? "Each team has space for at least 14 desks and 14 meeting seats." : "Each team has at least 14 desks and 14 meeting seats."), `${kind} in ${language}`);
        assert.ok(html.includes(plainWords(sayer(language)("create.fits", { teams: 10, desks: 14 }))));
      }
    }
  } finally {
    personSettings.change({ language: previous });
  }
});

test("an excessive team count shows a fitting correction before creating anything", () => {
  const previous = personSettings.shown().language;
  try {
    for (const language of ["en", "th"] as const) {
      personSettings.change({ language });
      for (const [kind, teams] of [["village", 89], ["campus", 16], ["campus-empty", 16]] as const) {
        const html = plainWords(renderToStaticMarkup(React.createElement(CreateOfficeDialog, {
          ...inputs(kind, 20, teams + 1), preview: { layout: null, loading: true, failed: false },
        })));
        assert.ok(html.includes(language === "th" ? `ผังนี้รองรับได้ไม่เกิน ${teams} ทีม ลดจำนวนทีม` : `This layout fits up to ${teams} teams. Reduce the team count.`));
        assert.ok(html.includes(plainWords(sayer(language)("create.takeTeams", { teams }))));
        assert.match(html, /<footer><button[^>]*aria-disabled="true"/);
        assert.match(html, /value="Division"/);
        assert.ok(!html.includes("office-layout-preview"), "an invalid choice hides the previous preview immediately");
      }
    }
  } finally {
    personSettings.change({ language: previous });
  }
});

test("a member count without a fitting campus has no ineffective correction action", () => {
  const previous = personSettings.shown().language;
  try {
    for (const language of ["en", "th"] as const) {
      personSettings.change({ language });
      for (const kind of ["campus", "campus-empty"] as const) {
        const html = plainWords(renderToStaticMarkup(React.createElement(CreateOfficeDialog, inputs(kind, 1000, 63))));
        assert.ok(html.includes(language === "th" ? "ลดจำนวนสมาชิก" : "Reduce the member count."));
        assert.ok(!html.includes(plainWords(sayer(language)("create.takeTeams", { teams: 63 }))));
        assert.match(html, /<footer><button[^>]*aria-disabled="true"/);
        assert.ok(!html.includes("office-layout-map"));
      }
    }
  } finally {
    personSettings.change({ language: previous });
  }
});
