import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { personSettings } from "../../settings/browserSettings";
import { sayer } from "../words/words";
import { minimumTeamCount, officeCreationCounts, teamPeopleLimit, type NewOfficeMapKind } from "./newOfficeMap";
import type { CreateOfficeDialogProps } from "./CreateOfficeDialog";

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
