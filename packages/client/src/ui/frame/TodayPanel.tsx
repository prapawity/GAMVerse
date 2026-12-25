import type { ReactNode } from "react";
import { useShownSettings } from "../../settings/browserSettings";
import { useWords } from "../words/useWords";
import { Button, ListRow, Panel, Pages, StateNote } from "../kit";
import { Badge } from "../kit/Badge";
import { ChatPicture, chatName } from "./ChatPanel";
import { clock, dayWords } from "./clock";
import { useFrame, useRoom, useWishes } from "./frameContext";
import type { FrameState } from "./frameState";
import { nextAppointment } from "./nextStep";

const useDay = () => { const { language } = useShownSettings(), nowMs = useFrame((state) => state.nowMs); return dayWords(nowMs, language); };

function useAppointments(): readonly ReactNode[] {
  const say = useWords(), wishes = useWishes(), appointments = useFrame((state) => state.appointments), nowMs = useFrame((state) => state.nowMs);
  if (appointments.state !== "ready") return [<StateNote state={appointments.state} />];
  const next = nextAppointment(appointments.items, nowMs), left = appointments.items.filter((entry) => entry.toMs > nowMs);
  if (left.length === 0) return [<StateNote state="empty" title={say("today.none")} text={say("today.noneHelp")} />];
  return left.map((entry) => <ListRow key={entry.id} chosen={entry === next} picture={<span className="f-time">{clock(entry.fromMs)}</span>} name={entry.title} sub={<span className="f-preview">{entry.people ? `${entry.place} · ${say("today.people", { count: entry.people })}` : entry.place}</span>} onPress={() => wishes.open("rooms")} />);
}

const newChats = (state: FrameState) => state.chat.list;
function useNews(): readonly ReactNode[] {
  const say = useWords(), wishes = useWishes(), list = useFrame(newChats), read = (chat: string) => () => { wishes.openChat(chat); wishes.open("chat"); };
  return list.state !== "ready" ? [] : list.items.filter((chat) => chat.unread > 0).map((chat) => <ListRow key={chat.id} picture={<ChatPicture chat={chat} />} name={chatName(chat, say)} sub={<span className="f-preview">{chat.last}</span>} after={chat.lastMs !== undefined && <time className="f-when">{clock(chat.lastMs)}</time>} onPress={read(chat.id)} />);
}

const ROWS = { wide: [3, 3], usual: [1, 3], low: [1, 2] } as const;

/** The card of the morning: what comes today and who has written. It lies on the map until I close it. */
export function TodayCard() {
  const say = useWords(), wishes = useWishes(), { wide, low } = useRoom(), unread = useFrame((state) => state.chat.unread), appointments = useAppointments(), news = useNews(), day = useDay(), [most, mostNews] = ROWS[low ? "low" : wide ? "wide" : "usual"];
  return <aside className="k-card f-today" aria-label={say("today.title")} data-covers-map>
    <header><h2>{say("today.title")} <small>{day}</small></h2><Button icon="close" word={say("close")} onPress={() => wishes.showToday(false)} /></header>
    <div className="f-today-rows">{appointments.slice(0, most)}</div>
    {news.length > 0 && <><h3>{say("today.newMessages")} <Badge count={unread} name={say("badge.messages", { count: unread })} /></h3><div className="f-today-rows">{news.slice(0, mostNews)}</div></>}
  </aside>;
}

export function TodayPanel() {
  const say = useWords(), wishes = useWishes(), appointments = useAppointments(), news = useNews(), day = useDay(), heading = <h3 className="f-heading">{say("today.newMessages")}</h3>;
  return <Panel title={say("today.title")} sub={day} onClose={() => wishes.open(null)}><Pages count="pages">{[...appointments, ...(news.length > 0 ? [heading, ...news] : [])]}</Pages></Panel>;
}
