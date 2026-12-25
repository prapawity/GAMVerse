import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { useWords } from "../words/useWords";
import { Button, Choice, Icon, Pages, Panel, PersonRow, SearchField, StateNote } from "../kit";
import { useFrame, useMainPlace, useRoom, useWishes } from "./frameContext";
import type { Person } from "./frameState";
import { knowsMore, findPeople, listWith, peopleOf, tabsOf, type PeopleTab } from "./peopleList";

/** Steps of "Louder" and "Quieter", and the loudest; 1 is as it comes. */
export const LOUDNESS = { step: .25, most: 1.5 };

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
  const searchField = <SearchField first label={say(tight || low ? "people.searchShort" : knowsMore(all) ? "people.search" : "people.searchName")} value={typed} onChange={(value) => { setTyped(value); wishes.choose(null); }} />;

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
  const [more, setMore] = useState(false);
  const mayAsk = useFrame((state) => state.may.speakToAll);
  const leads = useFrame((state) => state.may.hostTalk);
  const partner = useFrame((state) => state.talk?.people.find((one) => one.id === person.id));
  const shares = useFrame((state) => state.shared?.by === person.id);
  const loudness = partner?.loudness;
  const here = person.state !== "off";
  const busy = person.state === "busy" || person.state === "meeting";
  if (more) return <div className="f-two">
    {here && <Button icon="walk" word={say(person.followed ? "people.stopFollowing" : "people.followShort")} onPress={() => wishes.follow(person.followed ? null : person.id)} />}
    {person.hasDesk && <Button icon="desk" word={say("people.goToDesk")} onPress={() => wishes.goToDeskOf(person.id)} />}
    {loudness !== undefined && <Loudness id={person.id} name={person.name} loudness={loudness} />}
    {here && <Button icon="pin" word={say("people.showOnMap")} onPress={() => wishes.showOnMap(person.id)} />}
    {here && !busy && <Button icon="calendar" word={say("meet.ask")} onPress={() => wishes.meetInRoom(person.id)} />}
    {here && mayAsk && <Button icon="sound" word={say(person.speaksToAll ? "speak.stop" : "people.askToSpeakToAll")} onPress={() => wishes.askToSpeakToAll(person.id)} />}
    {leads && partner?.mic && <Button icon="mic" off word={say("host.micOffOf")} onPress={() => wishes.turnOff(person.id, "microphone")} />}
    {leads && partner?.camera && <Button icon="camera" off word={say("host.cameraOffOf")} onPress={() => wishes.turnOff(person.id, "camera")} />}
    {leads && shares && <Button icon="share" off word={say("host.shareOffOf")} onPress={() => wishes.turnOff(person.id, "screen_share")} />}
    <Button icon="back" word={say("people.lessTools")} onPress={() => setMore(false)} />
  </div>;
  return <>
    {!low && (person.more || person.place) && <div className="f-about">
      {person.more && <span className="k-state-line"><Icon name="clock" />{person.more}</span>}
      {person.place && <span className="k-state-line"><Icon name="pin" />{person.place}</span>}
    </div>}
    {busy && <p className="f-text">{say("people.closed")}</p>}
    {withStep && <GoTo person={person} />}
    <div className="f-two">
      {here && !busy && <Button icon="bell" word={say("people.askToCome")} onPress={() => wishes.askToCome(person.id)} />}
      {here && <Button icon="letter" word={say("people.write")} onPress={() => wishes.write(person.id)} />}
      {here && !busy && <Button icon="wave" word={say("people.wave")} onPress={() => wishes.wave(person.id)} />}
      {(here || person.hasDesk) && <Button icon="dots" word={say("more")} onPress={() => setMore(true)} />}
    </div>
  </>;
}

/** For my ears only. */
export function Loudness({ id, name, loudness }: { id: string; name: string; loudness: number }) {
  const say = useWords();
  const wishes = useWishes();
  const set = (by: number) => () => wishes.setLoudness(id, Math.min(LOUDNESS.most, Math.max(0, loudness + by * LOUDNESS.step)));
  return <div className="f-loudness" role="group" aria-label={say("people.howLoudOf", { name })}>
    <Button icon="minus" word={say("voice.quieter")} stopped={loudness <= 0} onPress={set(-1)} />
    <Button icon="plus" word={say("voice.louder")} stopped={loudness >= LOUDNESS.most} onPress={set(1)} />
    <span className="k-heard-only" role="status">{say("voice.percent", { count: Math.round(loudness * 100) })}</span>
  </div>;
}
