import { ProfileButton } from "./ProfilePanel";
import { useWords } from "../words/useWords";
import { Rail, RailGap, RailItem } from "../kit";
import { useFrame, useRoom, useWishes } from "./frameContext";
import type { PanelName } from "./frameState";

/** Panels that are reached through the menu light its door. */
const IN_MENU: ReadonlySet<PanelName> = new Set(["menu", "furnish", "invite", "run", "help", "leave"]);

/** Communication first, followed by rooms, navigation and office tools. */
export function OfficeRail() {
  const say = useWords(), wishes = useWishes(), open = useFrame((state) => state.open), unread = useFrame((state) => state.chat.unread);
  const door = (panel: PanelName) => () => wishes.open(open === panel ? null : panel);
  return <Rail name={say("rail.name")}>
    <RailItem compact icon="people" word={say("rail.people")} chosen={open === "people"} onPress={door("people")} />
    <RailItem compact icon="chat" word={say("rail.chat")} chosen={open === "chat"} count={unread} countName={say("badge.messages", { count: unread })} onPress={door("chat")} />
    <RailGap />
    <RailItem compact icon="calendar" word={say("rail.rooms")} chosen={open === "rooms" || open === "today"} onPress={door(open === "today" ? "today" : "rooms")} />
    <RailItem compact icon="bell" word={say("activities.title")} chosen={open === "activities" || open === "missed"} onPress={door(open === "missed" ? "missed" : "activities")} />
    <RailItem compact icon="menu" word={say("rail.menu")} chosen={open !== null && IN_MENU.has(open)} onPress={door("menu")} />
  </Rail>;
}

/** On a phone: office navigation and personal tools. */
export function PhoneTop() {
  const say = useWords(), wishes = useWishes(), { tight } = useRoom(), open = useFrame((state) => state.open), here = useFrame((state) => state.office.here), place = useFrame((state) => state.office.place);
  const chat = useFrame((state) => state.share !== null), unread = useFrame((state) => state.chat.unread), lost = useFrame((state) => state.line.state === "lost");
  const door = (panel: PanelName) => () => wishes.open(open === panel ? null : panel), people = say("rail.people");
  return <header className="f-top k-area">
    <RailItem compact icon="people" word={people} value={here === null || tight || chat ? undefined : here} chosen={open === "people"} onPress={door("people")} />
    {chat ? <RailItem compact icon="chat" word={say("rail.chat")} chosen={open === "chat"} count={unread} countName={say("badge.messages", { count: unread })} onPress={door("chat")} />
      : !tight && <strong className="f-where">{lost ? say("line.lostShort") : place}</strong>}
    <RailItem compact icon="menu" word={say("rail.menu")} chosen={open !== null && IN_MENU.has(open)} onPress={door("menu")} />
    <ProfileButton />
  </header>;
}
