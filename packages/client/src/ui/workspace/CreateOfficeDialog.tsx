import { useRef, useState } from "react";
import { EntryProblem } from "../entry/EntryPage";
import { Button, Choice, SearchField, TextField } from "../kit";
import { useWords } from "../words/useWords";
import { CalmDialog } from "./CalmDialog";
import { NEW_OFFICE_MAPS, PEOPLE_MAX_COUNT, PEOPLE_MIN_COUNT, peopleCountFits, TEAM_MAX_PEOPLE, teamsNeeded, wholeNumber, type NewOfficeMapKind } from "./newOfficeMap";
import { MAX_OFFICE_TEAM_COUNT, TEAM_NAME_MAX_CHARACTERS, defaultOfficeTeamName } from "./teamNames";

const OFFICE_NAME_MAX_CHARACTERS = 64;
/** So many names stand on the sheet at once; the others are on the next pages. */
const NAMES_ON_A_PAGE = 6;

export interface CreateOfficeDialogProps {
  name: string; totalPeople: number; teamCount: number; teamNames: string[]; teamNamesValid: boolean; peoplePerTeam: number; inputsValid: boolean;
  mapKind: NewOfficeMapKind; busy: boolean; error: string | null; creationEnabled: boolean | null;
  onNameChange(value: string): void; onTotalPeopleChange(value: number): void; onTeamCountChange(value: number): void; onTeamNameChange(index: number, value: string): void;
  onMapKindChange(value: NewOfficeMapKind): void; onSubmit(): void; onClose(): void;
}

/** A new office: its name, how many people, the names of the teams, and the kind of map. */
export function CreateOfficeDialog(props: CreateOfficeDialogProps) {
  const say = useWords(), nameField = useRef<HTMLInputElement>(null), needed = teamsNeeded(props.totalPeople);
  const whyNot = props.creationEnabled === false ? say("lobby.creationOff") : props.creationEnabled === null ? say("lobby.creationUnknown") : undefined;
  const shown = (count: number) => Number.isNaN(count) ? "" : String(count);
  return <CalmDialog title={say("entry.newOffice")} sub={say("create.text")} initialFocusRef={nameField} onClose={() => { if (!props.busy) props.onClose(); }} foot={<>
    {props.error && <EntryProblem text={props.error} />}
    <Button wide kind="main" icon="plus" word={say(props.busy ? "create.making" : "create.make")} why={whyNot} busy={props.busy} stopped={!props.inputsValid || !props.teamNamesValid} onPress={props.onSubmit} />
  </>}>
    <form className="calm-form" noValidate onSubmit={(event) => { event.preventDefault(); props.onSubmit(); }}>
      <TextField label={say("create.name")} inputRef={nameField} maxLength={OFFICE_NAME_MAX_CHARACTERS} value={props.name} onChange={props.onNameChange} />
      <div className="calm-numbers">
        <TextField label={say("create.people")} inputMode="numeric" value={shown(props.totalPeople)} onChange={(text) => props.onTotalPeopleChange(wholeNumber(text))} />
        <TextField label={say("create.teams")} inputMode="numeric" value={shown(props.teamCount)} onChange={(text) => props.onTeamCountChange(Math.min(wholeNumber(text), MAX_OFFICE_TEAM_COUNT))} />
      </div>
      {props.inputsValid ? <p>{say("create.fits", { teams: props.teamCount, desks: props.peoplePerTeam })}</p> : !peopleCountFits(props.totalPeople) ? <EntryProblem text={say("create.peopleRule", { least: PEOPLE_MIN_COUNT, most: PEOPLE_MAX_COUNT })} />
        : <><EntryProblem text={say("create.tooFewTeams", { people: props.totalPeople, teams: needed, most: TEAM_MAX_PEOPLE })} /><Button icon="tick" word={say("create.takeTeams", { teams: needed })} onPress={() => props.onTeamCountChange(needed)} /></>}
      <TeamNames {...props} />
      <section className="calm-part calm-below"><Choice<NewOfficeMapKind> name={say("create.map")} nameShown value={props.mapKind} onChoose={props.onMapKindChange}
        answers={(Object.keys(NEW_OFFICE_MAPS) as NewOfficeMapKind[]).map((kind) => ({ value: kind, word: say(NEW_OFFICE_MAPS[kind].word), sub: say(NEW_OFFICE_MAPS[kind].help) }))} /></section>
      <input type="submit" hidden />
    </form>
  </CalmDialog>;
}

function TeamNames({ teamNames, teamCount, teamNamesValid, onTeamNameChange }: CreateOfficeDialogProps) {
  const say = useWords(), [search, setSearch] = useState(""), [page, setPage] = useState(0), wanted = search.trim().toLocaleLowerCase();
  const found = teamNames.map((name, index) => ({ name, index })).filter(({ name, index }) => !wanted || defaultOfficeTeamName(index).toLocaleLowerCase().includes(wanted) || name.toLocaleLowerCase().includes(wanted));
  const pages = Math.max(1, Math.ceil(found.length / NAMES_ON_A_PAGE)), shown = Math.min(page, pages - 1);
  if (teamCount === 0 || teamNames.length === 0) return null;
  return <section className="calm-part"><h3>{say("create.teamNames")}</h3><p>{say("create.teamNamesHelp")}</p>
    {teamNames.length > NAMES_ON_A_PAGE && <SearchField label={say("create.findTeam")} value={search} onChange={(text) => { setSearch(text); setPage(0); }} />}
    <div className="calm-numbers">{found.slice(shown * NAMES_ON_A_PAGE, (shown + 1) * NAMES_ON_A_PAGE).map(({ name, index }) => <TextField key={index} label={defaultOfficeTeamName(index)} maxLength={TEAM_NAME_MAX_CHARACTERS} value={name} onChange={(text) => onTeamNameChange(index, text)} />)}</div>
    {found.length === 0 && <p role="status">{say("create.noTeam")}</p>}
    {pages > 1 && <nav className="e-turner"><Button icon="left" word={say("pages.previous")} stopped={shown === 0} onPress={() => setPage(shown - 1)} /><p role="status">{say("pages.page", { page: shown + 1, all: pages })}</p><Button icon="right" word={say("pages.next")} stopped={shown === pages - 1} onPress={() => setPage(shown + 1)} /></nav>}
    {!teamNamesValid && <EntryProblem text={say("create.namesMissing")} />}
  </section>;
}
