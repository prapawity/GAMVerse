import { useDeferredValue, useMemo, useState } from "react";
import { useWords } from "../words/useWords";
import { Button, Choice, Icon, Pages, Panel, PersonRow, PersonStateLine, SearchField, StateNote } from "../kit";
import { useFrame, useMainPlace, useRoom, useWishes } from "./frameContext";
import type { Person } from "./frameState";
import { findPeople, peopleOf, searchWords, type PeopleTab } from "./peopleList";

/** Steps of "Louder" and "Quieter", and the loudest; 1 is as it comes. */
export const LOUDNESS = { step: .25, most: 1.5 };

/** Finding somebody, and what one can do with the one that is chosen. The map shows them and me meanwhile. */
export function PeoplePanel() {
  const say = useWords(), wishes = useWishes(), { low, tight } = useRoom(), people = useFrame((state) => state.people), chosen = useFrame((state) => state.chosen), office = useFrame((state) => state.office), main = useMainPlace(), [typed, setTyped] = useState(""), [tab, setTab] = useState<PeopleTab>("here"), search = useDeferredValue(typed);
  const all = people.state === "ready" ? people.items : [], list = useMemo(() => search.trim() ? findPeople(all, search) : peopleOf(all, tab), [all, search, tab]);
  const person = list.find((one) => one.id === chosen), close = () => { wishes.choose(null); wishes.open(null); };
  const count = (kind: PeopleTab, word: string) => ({ value: kind, word: tight || people.state !== "ready" ? word : `${word} ${kind === "here" && office.here !== null ? office.here : kind === "all" && office.all !== null ? office.all : peopleOf(all, kind).length}` });
  const foot = person && (person.state === "off" ? <Button wide kind={main === "panel" ? "main" : "quiet"} icon="letter" word={say("people.writeTo", { name: person.name })} onPress={() => wishes.write(person.id)} />
    : <Button wide kind={main === "panel" ? "main" : "quiet"} icon="walk" word={say("people.walkTo", { name: person.name })} onPress={() => wishes.walkTo(person.id)} />);
  return <Panel title={say("rail.people")} staysOpen={Boolean(person)} foot={foot} onClose={close}>
    <SearchField first label={say(tight || low ? "people.searchShort" : "people.search")} value={typed} onChange={(value) => { setTyped(value); wishes.choose(null); }} />
    {people.state !== "ready" ? <StateNote state={people.state} /> : <>
      {!typed.trim() ? <Choice<PeopleTab> look="tabs" name={say("rail.people")} value={tab} onChoose={(next) => { setTab(next); wishes.choose(null); }} answers={[count("here", say("people.hereNow")), count("team", say("people.myTeam")), count("all", say("people.everybody"))]} />
        : list.length > 0 && !low && <h3 className="f-heading" role="status">{say("people.found", { count: list.length, all: office.all ?? all.length })}</h3>}
      {list.length === 0 ? <StateNote state="empty" title={say(typed.trim() ? "people.noneFound" : "people.nobodyHere")} text={typed.trim() ? undefined : say("people.nobodyHereHelp")} action={tab === "all" && !typed ? undefined : { word: say("people.seeEverybody"), icon: "people", onPress: () => { setTyped(""); setTab("all"); } }} />
        : <Pages>{list.map((one) => <PersonRow key={one.id} name={one.name} job={tight ? undefined : one.job ?? one.team} picture={one.picture} state={one.state} search={searchWords(search)} chosen={one === person} onPress={() => wishes.choose(one === person ? null : one.id)}>{one === person && <OpenPerson key={one.id} person={one} />}</PersonRow>)}</Pages>}
    </>}
  </Panel>;
}

function OpenPerson({ person }: { person: Person }) {
  const say = useWords(), wishes = useWishes(), { low } = useRoom(), [more, setMore] = useState(false), mayAsk = useFrame((state) => state.may.speakToAll), loudness = useFrame((state) => state.talk?.people.find((one) => one.id === person.id)?.loudness), here = person.state !== "off", busy = person.state === "busy" || person.state === "meeting";
  if (more) return <div className="f-two">
    {here && <Button icon="walk" word={say(person.followed ? "people.stopFollowing" : "people.followShort")} onPress={() => wishes.follow(person.followed ? null : person.id)} />}
    {person.hasDesk && <Button icon="desk" word={say("people.goToDesk")} onPress={() => wishes.goToDeskOf(person.id)} />}
    {loudness !== undefined && <Loudness id={person.id} name={person.name} loudness={loudness} />}
    {here && mayAsk && <Button icon="sound" word={say("people.askToSpeakToAll")} onPress={() => wishes.askToSpeakToAll(person.id)} />}
    <Button icon="back" word={say("people.lessTools")} onPress={() => setMore(false)} />
  </div>;
  return <>
    {!low && <div className="f-about"><PersonStateLine state={person.state} more={person.more} />{person.place && <span className="k-state-line"><Icon name="pin" />{person.place}</span>}</div>}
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
  const say = useWords(), wishes = useWishes(), set = (by: number) => () => wishes.setLoudness(id, Math.min(LOUDNESS.most, Math.max(0, loudness + by * LOUDNESS.step)));
  return <div className="f-loudness" role="group" aria-label={say("people.howLoudOf", { name })}><Button icon="minus" word={say("voice.quieter")} stopped={loudness <= 0} onPress={set(-1)} /><Button icon="plus" word={say("voice.louder")} stopped={loudness >= LOUDNESS.most} onPress={set(1)} /><span className="k-heard-only" role="status">{say("voice.percent", { count: Math.round(loudness * 100) })}</span></div>;
}
