import { useState } from "react";
import { Choice, Face, Icon, ListRow, Pages, Panel, StateNote } from "../kit";
import { useWords } from "../words/useWords";
import { clock } from "./clock";
import type { MissedEntry } from "./frameState";
import { useFrame, useWishes } from "./frameContext";

/** Office history and missed alerts share one entry. Log data is scoped by the authenticated API. */
export function ActivitiesPanel() {
  const say = useWords(), wishes = useWishes();
  const [tab, choose] = useState<"log" | "notifications">("log");
  const me = useFrame(state => state.me.id), people = useFrame(state => state.people);
  const list = useFrame(state => tab === "log" ? state.activities ?? state.missed : state.missed);
  return <Panel title={say("activities.title")} sub={say("activities.range")} onClose={() => wishes.open(null)}>
    <Choice<"log" | "notifications"> look="tabs" name={say("activities.title")} value={tab} onChoose={choose} answers={[
      { value: "log", word: say("activities.officeLog") }, { value: "notifications", word: say("activities.notifications") },
    ]} />
    {list.state !== "ready" ? <StateNote state={list.state} /> : !list.items.length ? <StateNote state="empty" title={say(tab === "log" ? "activities.empty" : "activities.noNotifications")} /> :
      <Pages>{list.items.map(entry => <ActivityEntry key={entry.id} entry={entry}
        onPress={entry.chat ? () => { wishes.openChat(entry.chat!); wishes.open("chat"); } : entry.person && entry.person !== me && people.state === "ready" && people.items.some(person => person.id === entry.person)
          ? () => { wishes.choose(entry.person!); wishes.open("people"); } : undefined} />)}</Pages>}
  </Panel>;
}

/** Historical entries without a current participant have no interactive action. */
export function ActivityEntry({ entry, onPress }: { entry: MissedEntry; onPress?: () => void }) {
  const picture = entry.picture ? <Face picture={entry.picture} /> : <span className="f-round"><Icon name={entry.icon ?? "bell"} /></span>;
  const time = <time className="f-when" dateTime={new Date(entry.atMs).toISOString()}>{clock(entry.atMs)}</time>;
  return onPress ? <ListRow picture={picture} name={entry.text} sub={entry.sub} after={time} onPress={onPress} />
    : <article className="k-row f-activity-entry">{picture}<span className="k-row-text"><span className="k-row-name">{entry.text}</span>{entry.sub && <span className="k-row-sub">{entry.sub}</span>}</span>{time}</article>;
}
