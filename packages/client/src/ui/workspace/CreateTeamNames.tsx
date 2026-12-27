import { useLayoutEffect, useRef, useState } from "react";
import { IconButton } from "../kit/IconButton";
import { SearchField, TextField } from "../kit";
import { EntryProblem } from "../entry/EntryPage";
import { useWords } from "../words/useWords";
import { defaultOfficeTeamName, TEAM_NAME_MAX_CHARACTERS } from "./teamNames";
import { officeTeamPage, TEAM_NAMES_PER_PAGE } from "./officeTeamNames";
import type { CreateOfficeDialogProps } from "./CreateOfficeDialog";

export function CreateTeamNames({ teamNames, teamCount, teamNamesValid, peoplePerTeam, onTeamNameChange }: CreateOfficeDialogProps) {
  const say = useWords(), [search, setSearch] = useState(""), [page, setPage] = useState(0), [pinned, setPinned] = useState<number | null>(null);
  const heading = useRef<HTMLHeadingElement>(null), focusPage = useRef(false);
  const { pages, shown, total, rows } = officeTeamPage(teamNames, search, page, defaultOfficeTeamName, pinned);
  useLayoutEffect(() => {
    if (!focusPage.current) return;
    focusPage.current = false;
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "start" });
  }, [shown]);
  const turn = (next: number) => { focusPage.current = true; setPinned(null); setPage(next); };
  if (teamCount === 0 || teamNames.length === 0) return null;
  return <section className="calm-part office-team-names">
    <h3 ref={heading} tabIndex={-1} aria-label={`${say("create.teamNames")} · ${say("pages.page", { page: shown + 1, all: pages })}`}>{say("create.teamNames")}</h3>
    <p>{say("create.teamNamesHelp")}</p>
    {teamNames.length > TEAM_NAMES_PER_PAGE && <SearchField label={say("create.findTeam")} value={search} onChange={text => { setSearch(text); setPinned(null); setPage(0); }} />}
    <div className="calm-numbers">{rows.map(({ name, index }) => <div className="office-team-field" key={index}>
      <TextField label={defaultOfficeTeamName(index)} maxLength={TEAM_NAME_MAX_CHARACTERS} value={name} onChange={text => { setPinned(index); onTeamNameChange(index, text); }} />
      <small>{say("create.teamDeskCount", { count: Number.isFinite(peoplePerTeam) ? peoplePerTeam : "–" })}</small>
    </div>)}</div>
    {total === 0 && <p role="status">{say("create.noTeam")}</p>}
    {pages > 1 && <nav className="office-team-pages" aria-label={say("create.teamNames")}>
      <IconButton icon="left" word={say("pages.previous")} stopped={shown === 0} onPress={() => turn(shown - 1)} />
      <p role="status" aria-live="polite">{say("pages.page", { page: shown + 1, all: pages })}</p>
      <IconButton icon="right" word={say("pages.next")} stopped={shown === pages - 1} onPress={() => turn(shown + 1)} />
    </nav>}
    {!teamNamesValid && <EntryProblem text={say("create.namesMissing")} />}
  </section>;
}
