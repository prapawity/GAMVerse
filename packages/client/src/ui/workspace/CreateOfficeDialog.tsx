import { CreateTeamNames } from "./CreateTeamNames";
import { CreateLayoutPreview } from "./CreateLayoutPreview";
import { MIN_OFFICE_TEAM_PEOPLE, type RoomLayout } from "@gammyverse/shared";
import { useRef } from "react";
import { EntryProblem } from "../entry/EntryPage";
import { Button, Choice, TextField } from "../kit";
import { useWords } from "../words/useWords";
import { CalmDialog } from "./CalmDialog";
import { NEW_OFFICE_MAPS, maxPeopleForOfficeMap, PEOPLE_MIN_COUNT, peopleCountFits, teamCorrection, wholeNumber, type NewOfficeMapKind } from "./newOfficeMap";
import { MAX_OFFICE_TEAM_COUNT } from "./teamNames";

const OFFICE_NAME_MAX_CHARACTERS = 64;

export interface CreateOfficeDialogProps {
  name: string; totalPeople: number; teamCount: number; teamNames: string[]; teamNamesValid: boolean; peoplePerTeam: number; inputsValid: boolean;
  mapKind: NewOfficeMapKind; busy: boolean; error: string | null; creationEnabled: boolean | null; templateReady?: boolean;
  onNameChange(value: string): void; onTotalPeopleChange(value: number): void; onTeamCountChange(value: number): void; onTeamNameChange(index: number, value: string): void;
  preview?: { layout: RoomLayout | null; loading: boolean; failed: boolean };
  onChooseTenTeams?(): void;
  onMapKindChange(value: NewOfficeMapKind): void; onSubmit(): void; onClose(): void;
}

/** A new office: its name, how many people, the names of the teams, and the kind of map. */
export function CreateOfficeDialog(props: CreateOfficeDialogProps) {
  const say = useWords(), nameField = useRef<HTMLInputElement>(null);
  const most = maxPeopleForOfficeMap(props.mapKind);
  const correction = !props.inputsValid && peopleCountFits(props.totalPeople, most) ? teamCorrection(props.totalPeople, props.teamCount, props.mapKind) : null;
  const whyNot = props.creationEnabled === false ? say("lobby.creationOff") : props.creationEnabled === null ? say("lobby.creationUnknown") : props.templateReady === false ? say("create.previewLoading") : undefined;
  const shown = (count: number) => Number.isNaN(count) ? "" : String(count);
  return <CalmDialog title={say("entry.newOffice")} initialFocusRef={nameField} onClose={() => { if (!props.busy) props.onClose(); }} foot={<>
    {props.error && <EntryProblem text={props.error} />}
    <Button wide kind="main" icon="plus" word={say(props.busy ? "create.making" : "create.make")} why={whyNot} busy={props.busy} stopped={props.templateReady === false || !props.inputsValid || !props.teamNamesValid} onPress={props.onSubmit} />
  </>}>
    <form className="calm-form office-create" noValidate onSubmit={(event) => { event.preventDefault(); props.onSubmit(); }}>
      <p>{say(props.mapKind === "campus-empty" ? "create.emptyText" : "create.text", { least: MIN_OFFICE_TEAM_PEOPLE })}</p>
      <TextField label={say("create.name")} inputRef={nameField} maxLength={OFFICE_NAME_MAX_CHARACTERS} value={props.name} onChange={props.onNameChange} />
      <div className="calm-numbers">
        <TextField label={say("create.people")} inputMode="numeric" value={shown(props.totalPeople)} onChange={(text) => props.onTotalPeopleChange(wholeNumber(text))} />
        <TextField label={say("create.teams")} inputMode="numeric" value={shown(props.teamCount)} onChange={(text) => props.onTeamCountChange(Math.min(wholeNumber(text), MAX_OFFICE_TEAM_COUNT))} />
      </div>
      <Button wide icon="people" word={say("create.tenTeams")} sub={say("create.tenTeamsHelp")} stopped={props.busy} onPress={props.onChooseTenTeams} />
      {props.inputsValid ? <p>{say("create.fits", { teams: props.teamCount, desks: props.peoplePerTeam })}</p> : !peopleCountFits(props.totalPeople, most) ? <EntryProblem text={say("create.peopleRule", { least: PEOPLE_MIN_COUNT, most })} />
        : correction && <><EntryProblem text={correction.problem} />{correction.teams !== null && <Button icon="tick" word={say("create.takeTeams", { teams: correction.teams })} onPress={() => props.onTeamCountChange(correction.teams!)} />}</>}
      {props.inputsValid && props.preview && <CreateLayoutPreview {...props.preview} />}
      <CreateTeamNames {...props} />
      <section className="calm-part calm-below"><Choice<NewOfficeMapKind> name={say("create.map")} nameShown value={props.mapKind} onChoose={props.onMapKindChange}
        answers={(Object.keys(NEW_OFFICE_MAPS) as NewOfficeMapKind[]).map((kind) => ({ value: kind, word: say(NEW_OFFICE_MAPS[kind].word), sub: say(NEW_OFFICE_MAPS[kind].help) }))} /></section>
      <input type="submit" hidden />
    </form>
  </CalmDialog>;
}
