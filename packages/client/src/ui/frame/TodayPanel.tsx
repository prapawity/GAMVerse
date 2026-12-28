import { IconButton } from "../kit/IconButton";
import { useShownSettings } from "../../settings/browserSettings";
import { useWords } from "../words/useWords";
import { Pages, StateNote } from "../kit";

import { clock, dayWords } from "./clock";
import { useFrame, useWishes } from "./frameContext";

import { nextAppointment } from "./nextStep";

const useDay = () => { const { language } = useShownSettings(), nowMs = useFrame((state) => state.nowMs); return dayWords(nowMs, language); };

export function TodayPanel() {
  const say = useWords(), wishes = useWishes(), day = useDay();
  const appointments = useFrame(state => state.appointments), nowMs = useFrame(state => state.nowMs);
  if (appointments.state !== "ready") return <StateNote state={appointments.state} />;
  const next = nextAppointment(appointments.items, nowMs);
  const left = appointments.items.filter(entry => entry.toMs > nowMs);
  return <>
    <h3>{day}</h3>
    {!left.length ? <StateNote state="empty" title={say("today.none")} /> : <Pages count="pages">{left.map(entry =>
      <div className="f-place" key={entry.id} aria-current={entry === next ? "time" : undefined}>
        <span className="f-time">{clock(entry.fromMs)}</span>
        <p><strong>{entry.title}</strong><small>{entry.place}{entry.people ? " · " + say("today.people", { count: entry.people }) : ""}</small></p>
        {entry.room && <IconButton icon="walk" word={say("places.walkTo", { name: entry.place })} onPress={() => wishes.goToRoom(entry.room)} />}
      </div>
    )}</Pages>}
  </>;
}
