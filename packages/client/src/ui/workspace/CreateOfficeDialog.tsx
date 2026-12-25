import { useId, useRef, useState, type FormEvent } from "react";
import { NEW_OFFICE_MAPS, TEAM_MAX_PEOPLE, teamsNeeded, type NewOfficeMapKind } from "./newOfficeMap";
import { WorkspaceDialog } from "./WorkspaceDialog";
import { MAX_OFFICE_TEAM_COUNT, TEAM_NAME_MAX_CHARACTERS, defaultOfficeTeamName } from "./teamNames";
import "./CreateOfficeDialog.css";

const OFFICE_NAME_MIN_CHARACTERS = 2;
const OFFICE_NAME_MAX_CHARACTERS = 64;
const PEOPLE_MIN_COUNT = 1;
const PEOPLE_MAX_COUNT = 4_000;
const TEAMS_MIN_COUNT = 1;
const TEAMS_MAX_COUNT = MAX_OFFICE_TEAM_COUNT;
const WHOLE_NUMBER_STEP_COUNT = 1;
const CREATE_LABEL = "Create office";
const CLOSE_LABEL = "Close create office";
const NAME_LABEL = "Office name";
const PEOPLE_LABEL = "Total people";
const TEAMS_LABEL = "Teams";
const TEAM_NAMES_LABEL = "Team names";
const TEAM_NAMES_HINT = "Search for a team or move through the pages. Names appear on its generated offices.";
const REQUIRED_TEAM_NAME_LABEL = "Enter a name for every team.";
const TEAM_NAME_PAGE_SIZE = 8;
const MAP_LABEL = "Map";
const DESCRIPTION_LABEL = "Set a name and the number of people. We’ll make a map to fit.";
const PEOPLE_RULE_LABEL = `Write a number from ${PEOPLE_MIN_COUNT} to ${PEOPLE_MAX_COUNT.toLocaleString("en")}.`;
const tooFewTeamsLabel = (people: number, teams: number) => `${people} people need at least ${teams} teams, because a team has up to ${TEAM_MAX_PEOPLE} desks.`;
const useTeamsLabel = (teams: number) => `Take ${teams} teams`;
const teamsLabel = (teams: number, desks: number) => `${teams} ${teams === 1 ? "team" : "teams"} with ${desks} desks each. You can change the number of teams.`;
const CANCEL_LABEL = "Cancel";
const SUBMIT_LABEL = "Create office & map";
const CREATING_LABEL = "Creating…";
export interface CreateOfficeDialogProps {
  name: string; totalPeople: number; teamCount: number; teamNames: string[]; teamNamesValid: boolean; peoplePerTeam: number; inputsValid: boolean;
  mapKind: NewOfficeMapKind; busy: boolean; error: string | null; creationEnabled: boolean | null;
  onNameChange(value: string): void; onTotalPeopleChange(value: number): void; onTeamCountChange(value: number): void; onTeamNameChange(index: number, value: string): void;
  onMapKindChange(value: NewOfficeMapKind): void; onSubmit(event: FormEvent<HTMLFormElement>): void; onClose(): void;
}
export function CreateOfficeDialog(props: CreateOfficeDialogProps) {
  const id = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  const [teamSearch, setTeamSearch] = useState("");
  const [teamPage, setTeamPage] = useState(0);
  const namedTeamCount = props.teamNames.slice(0, props.teamCount).filter((name) => name.trim().length > 0).length;
  const query = teamSearch.trim().toLocaleLowerCase();
  const visibleTeamIndexes = Array.from({ length: Math.max(0, props.teamCount) }, (_, index) => index)
    .filter((index) => !query || defaultOfficeTeamName(index).toLocaleLowerCase().includes(query) || props.teamNames[index]?.toLocaleLowerCase().includes(query));
  const pageCount = Math.max(1, Math.ceil(visibleTeamIndexes.length / TEAM_NAME_PAGE_SIZE));
  const visiblePage = Math.min(teamPage, pageCount - 1);
  const pageTeamIndexes = visibleTeamIndexes.slice(visiblePage * TEAM_NAME_PAGE_SIZE, (visiblePage + 1) * TEAM_NAME_PAGE_SIZE);
  const needed = teamsNeeded(props.totalPeople), peopleValid = Number.isInteger(props.totalPeople) && props.totalPeople >= PEOPLE_MIN_COUNT && props.totalPeople <= PEOPLE_MAX_COUNT;
  const close = () => { if (!props.busy) props.onClose(); };
  return <WorkspaceDialog labelledBy={`${id}-title`} onClose={close} initialFocusRef={nameRef} className="office-creation-dialog">
    <form onSubmit={props.onSubmit} aria-busy={props.busy}>
      <header><h2 id={`${id}-title`}>{CREATE_LABEL}</h2><button type="button" disabled={props.busy} aria-label={CLOSE_LABEL} onClick={close}>×</button></header>
      <div className="office-creation-body"><p>{DESCRIPTION_LABEL}</p>
        <fieldset disabled={props.busy}>
          <label htmlFor={`${id}-name`}>{NAME_LABEL}</label><input ref={nameRef} id={`${id}-name`} required minLength={OFFICE_NAME_MIN_CHARACTERS} maxLength={OFFICE_NAME_MAX_CHARACTERS} value={props.name} onChange={event => props.onNameChange(event.target.value)} />
          <div className="office-creation-counts"><label htmlFor={`${id}-people`}>{PEOPLE_LABEL}<input id={`${id}-people`} type="number" min={PEOPLE_MIN_COUNT} max={PEOPLE_MAX_COUNT} step={WHOLE_NUMBER_STEP_COUNT} value={props.totalPeople} onChange={event => props.onTotalPeopleChange(Number(event.target.value))} /></label>
            <label htmlFor={`${id}-teams`}>{TEAMS_LABEL}<input id={`${id}-teams`} type="number" min={TEAMS_MIN_COUNT} max={TEAMS_MAX_COUNT} step={WHOLE_NUMBER_STEP_COUNT} value={props.teamCount} onChange={event => props.onTeamCountChange(Number(event.target.value))} /></label></div>
          {props.inputsValid ? <p>{teamsLabel(props.teamCount, props.peoplePerTeam)}</p> : !peopleValid ? <p role="alert">{PEOPLE_RULE_LABEL}</p>
            : <p role="alert">{tooFewTeamsLabel(props.totalPeople, needed)} <button type="button" onClick={() => props.onTeamCountChange(needed)}>{useTeamsLabel(needed)}</button></p>}
        </fieldset>
        <fieldset disabled={props.busy} className="office-creation-team-names"><legend>{TEAM_NAMES_LABEL}</legend><p>{TEAM_NAMES_HINT}</p>
          <div className="office-creation-team-name-toolbar">
            <label htmlFor={`${id}-team-search`}>Find a team<input id={`${id}-team-search`} type="search" value={teamSearch} placeholder="Search team name or number" onChange={(event) => { setTeamSearch(event.target.value); setTeamPage(0); }} /></label>
            <span className="office-creation-team-progress" aria-live="polite"><strong>{namedTeamCount}</strong> / {props.teamCount} named</span>
          </div>
          <div className="office-creation-team-progress-track" role="progressbar" aria-label="Teams named" aria-valuemin={0} aria-valuemax={Math.max(1, props.teamCount)} aria-valuenow={namedTeamCount}><span style={{ width: `${props.teamCount ? namedTeamCount / props.teamCount * 100 : 0}%` }} /></div>
          <div className="office-creation-team-name-fields">{pageTeamIndexes.map((index) => <label key={index} htmlFor={`${id}-team-${index + 1}`}><span>{defaultOfficeTeamName(index)}</span><input id={`${id}-team-${index + 1}`} name={`team-name-${index + 1}`} required maxLength={TEAM_NAME_MAX_CHARACTERS} value={props.teamNames[index] ?? ""} onChange={event => props.onTeamNameChange(index, event.target.value)} /></label>)}</div>
          {visibleTeamIndexes.length === 0 && <p className="office-creation-team-empty">No teams match “{teamSearch}”.</p>}
          {visibleTeamIndexes.length > TEAM_NAME_PAGE_SIZE && <nav className="office-creation-team-pages" aria-label="Team name pages"><button type="button" disabled={visiblePage === 0} onClick={() => setTeamPage((page) => Math.max(0, page - 1))}>Previous</button><span>Page {visiblePage + 1} of {pageCount}</span><button type="button" disabled={visiblePage >= pageCount - 1} onClick={() => setTeamPage((page) => Math.min(pageCount - 1, page + 1))}>Next</button></nav>}
          {!props.teamNamesValid && <p role="alert">{REQUIRED_TEAM_NAME_LABEL}</p>}
        </fieldset>
        <fieldset disabled={props.busy} className="office-creation-interiors"><legend>{MAP_LABEL}</legend>
          {(Object.keys(NEW_OFFICE_MAPS) as NewOfficeMapKind[]).map((kind) => <label key={kind}><input type="radio" name={`${id}-map`} value={kind} checked={props.mapKind === kind} onChange={() => props.onMapKindChange(kind)} />
            <span><strong>{NEW_OFFICE_MAPS[kind].label}</strong><small>{NEW_OFFICE_MAPS[kind].hint}</small></span></label>)}
        </fieldset>
        {props.creationEnabled !== true && <p role="status">{props.creationEnabled === false ? "New offices are turned off at the moment. Ask the person who looks after GAMVerse." : "Checking whether new offices are possible…"}</p>}
        {props.error && <p role="alert">{props.error}</p>}
      </div>
      <footer><button type="button" disabled={props.busy} onClick={close}>{CANCEL_LABEL}</button><button className="office-creation-submit" type="submit" disabled={props.busy || props.creationEnabled !== true || !props.inputsValid || !props.teamNamesValid}>{props.busy ? CREATING_LABEL : SUBMIT_LABEL}</button></footer>
    </form>
  </WorkspaceDialog>;
}
