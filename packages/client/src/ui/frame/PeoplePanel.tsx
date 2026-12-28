import "./socialPanels.css";
import { IconButton } from "../kit/IconButton";
import { firstInvite } from "./nextStep";
import { useDeferredValue, useEffect, useMemo, useState, useRef } from "react";
import { useWords } from "../words/useWords";
import { Button, Choice, Icon, Pages, Panel, PersonRow, SearchField, StateNote } from "../kit";
import { useFrame, useMainPlace, useRoom, useWishes } from "./frameContext";
import type { Person } from "./frameState";
import { PersonTools } from "./PersonTools";
export { Loudness, LOUDNESS } from "./PersonTools";
import { askToCome, knowsMore, findPeople, listWith, peopleOf, tabsOf, type PeopleTab } from "./peopleList";

const TAB_WORDS = { here: "people.hereNow", team: "people.myTeam", all: "people.everybody" } as const;
/** On a phone, so that no word breaks. */
const TAB_WORDS_SHORT = { here: "people.hereShort", team: "people.teamShort", all: "people.allShort" } as const;
const NOBODY: readonly Person[] = [];

/** Finding somebody, and what one can do with the one that is chosen. The map shows them and me meanwhile. */
export function PeoplePanel() {
  const say = useWords();
  const wishes = useWishes();
  const { phone, low, tight } = useRoom();
  const people = useFrame((state) => state.people);
  const first = useFrame(firstInvite), main = useMainPlace();
  const chosen = useFrame((state) => state.chosen);
  const saysDone = useFrame((state) => state.done !== null);
  const [typed, setTyped] = useState("");
  const [tab, setTab] = useState<PeopleTab>("here");
  const search = useDeferredValue(typed);
  const all = people.state === "ready" ? people.items : NOBODY;
  const found = useMemo(() => search.trim() ? findPeople(all, search) : { people: peopleOf(all, tab), words: "" }, [all, search, tab]);
  const list = found.people;
  const at = list.findIndex((one) => one.id === chosen);
  const person = list[at];
  const ready = people.state === "ready";

  // Chosen on the map or in "What I missed": the list turns to where this person is.
  useEffect(() => {
    if (chosen === null || !ready) return;
    const next = listWith(all, chosen, typed, tab);
    setTyped(next.typed);
    setTab(next.tab);
    // Only a new choice turns the list, not somebody who comes or goes.
  }, [chosen, ready]);

  const close = () => { wishes.choose(null); wishes.open(null); };
  const seeTab = (next: PeopleTab) => { setTab(next); wishes.choose(null); };
  const counts: Readonly<Record<PeopleTab, number>> = { here: peopleOf(all, "here").length, team: peopleOf(all, "team").length, all: all.length };
  const tabWord = (kind: PeopleTab) => {
    const word = say((phone ? TAB_WORDS_SHORT : TAB_WORDS)[kind]);
    return tight || !ready ? word : `${word} ${counts[kind]}`;
  };
  // With little height the search stands beside the title, and the next step in the row it belongs to: more people fit on a page.
  const flat = low && !phone;
  const searchField = <div className="f-people-search"><SearchField first label={say(tight || low ? "people.searchShort" : knowsMore(all) ? "people.search" : "people.searchName")} value={typed} onChange={(value) => { setTyped(value); wishes.choose(null); }} /></div>;

  if (first) return <Panel title={say("rail.people")} onClose={close}
    foot={<Button wide kind={main === "panel" ? "main" : "quiet"} icon="add" word={say("invite.title")} onPress={() => wishes.open("invite")} />}>
    <StateNote state="empty" title={say("invite.first")} />
  </Panel>;

  // On a phone the opened person needs the room of the tabs, and what has just been done the room of the next step.
  return <Panel title={say("rail.people")} staysOpen={Boolean(person)} beside={flat ? searchField : undefined} foot={person && !flat && !(phone && saysDone) && <GoTo person={person} />} onClose={close}>
    {!flat && searchField}
    {people.state !== "ready" ? <StateNote state={people.state} /> : <>
      {phone && person ? null : !typed.trim()
        ? <Choice<PeopleTab> look="tabs" name={say("rail.people")} value={tab} onChoose={seeTab} answers={tabsOf(all).map((kind) => ({ value: kind, word: tabWord(kind) }))} />
        : list.length > 0 && !low && <h3 className="f-heading" role="status">{say("people.found", { count: list.length, all: all.length })}</h3>}
      {list.length === 0
        ? <StateNote state="empty" title={say(typed.trim() ? "people.noneFound" : "people.nobodyHere")} text={typed.trim() ? undefined : say("people.nobodyHereHelp")}
            action={tab === "all" && !typed ? undefined : { word: say("people.seeEverybody"), icon: "people", onPress: () => { setTyped(""); setTab("all"); } }} />
        : <Pages keep={person ? { id: person.id, at } : null}>{list.map((one) => <PersonRow key={one.id} opens name={one.name} job={tight ? undefined : one.job ?? one.team} picture={one.picture} state={one.state} search={found.words}
            chosen={one === person} onPress={() => wishes.choose(one === person ? null : one.id)}>
            {one === person && <OpenPerson key={one.id} person={one} withStep={flat} />}
          </PersonRow>)}</Pages>}
    </>}
  </Panel>;
}

/** The next step with the chosen person. */
function GoTo({ person }: { person: Person }) {
  const say = useWords();
  const wishes = useWishes();
  const kind = useMainPlace() === "panel" ? "main" : "quiet";
  return person.state === "off"
    ? <Button wide kind={kind} icon="letter" word={say("people.writeTo", { name: person.name })} onPress={() => wishes.write(person.id)} />
    : <Button wide kind={kind} icon="walk" word={say("people.walkTo", { name: person.name })} onPress={() => wishes.walkTo(person.id)} />;
}

function OpenPerson({ person, withStep }: { person: Person; withStep: boolean }) {
  const say = useWords();
  const wishes = useWishes();
  const { low } = useRoom();
  const [more, setMore] = useState(false), moreButton = useRef<HTMLSpanElement>(null);
  const partner = useFrame((state) => state.talk?.people.find((one) => one.id === person.id));
  const ask = askToCome(useFrame(state => state.me.state), person.state, Boolean(partner));
  const here = person.state !== "off";
  const busy = person.state === "busy" || person.state === "meeting";
  if (more) return <PersonTools person={person} onBack={() => { setMore(false); requestAnimationFrame(() => moreButton.current?.querySelector("button")?.focus()); }} />;
  return <>
    {!low && (person.more || person.place) && <div className="f-about">
      {person.more && <span className="k-state-line"><Icon name="clock" />{person.more}</span>}
      {person.place && <span className="k-state-line"><Icon name="pin" />{person.place}</span>}
    </div>}
    {ask === "together" ? <p>{say("people.alreadyTogether")}</p> : busy && <p className="f-text">{say("people.closed")}</p>}
    {withStep && <GoTo person={person} />}
    <div className="f-person-actions">
      {ask === "needsFree" && <Button wide icon="bell" word={say("people.askToCome")} why={say("people.askNeedsFree")} />}
      {ask === "ready" && <Button icon="bell" word={say("people.askToCome")} onPress={() => wishes.askToCome(person.id)} />}
      {here && <IconButton icon="letter" word={say("people.write")} onPress={() => wishes.write(person.id)} />}
      {here && !busy && <IconButton icon="wave" word={say("people.wave")} onPress={() => wishes.wave(person.id)} />}
      {(here || person.hasDesk) && <span ref={moreButton} className="f-person-more"><IconButton icon="dots" word={say("more")} onPress={() => setMore(true)} /></span>}
    </div>
  </>;
}
