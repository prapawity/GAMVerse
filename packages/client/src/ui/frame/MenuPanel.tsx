import { phoneRoomsEntry } from "./roomEntry";
import { Button, Panel, type IconName } from "../kit";
import { useWords } from "../words/useWords";
import { useFrame, useRoom, useWishes } from "./frameContext";
import "./menuGroups.css";

/** Occasional tools grouped by purpose. Permissions remain owned by frame state. */
export function MenuPanel() {
  const say = useWords(), wishes = useWishes(), { phone } = useRoom();
  const may = useFrame(state => state.may);
  const me = useFrame(state => state.me), talk = useFrame(state => state.talk?.kind);
  const seat = useFrame(state => state.matters.find(entry => entry.kind === "seat"));
  const desk = useFrame(state => state.matters.find(entry => entry.kind === "freeDesk"));
  const places = useFrame(state => state.places), roomsEntry = phoneRoomsEntry(phone, places);
  const tool = (icon: IconName, word: string, onPress: () => void, shortcut?: string) =>
    <Button wide="start" kind="plain" icon={icon} word={word}
      after={!phone && shortcut ? <kbd>{shortcut}</kbd> : undefined} onPress={() => onPress()} />;
  return <Panel title={say("rail.menu")} onClose={() => wishes.open(null)}>
    <div className="f-menu-groups">
      <section className="f-menu-group" aria-label={say("menu.navigationGroup")}>
        <div className="f-menu-links">
          {seat && tool(seat.state === "sitting" ? "up" : "chair", say(seat.state === "sitting" ? "seat.stand" : seat.state === "freeBed" ? "seat.lie" : "seat.sit"), () => {
            wishes.open(null);
            if (seat.state === "sitting") wishes.standUp(); else wishes.sitDown();
          })}
          {!me.hasDesk && desk && tool("desk", say("me.makeDeskMine"), () => { wishes.open(null); wishes.takeDesk(desk.desk); })}
          {!me.hasDesk && !desk && tool("desk", say("desk.choose"), () => wishes.open("desks"))}
          {me.hasDesk && me.atDesk && <Button wide="start" kind="danger" icon="desk" word={say("desk.giveBack")} onPress={() => wishes.giveDeskBack()} />}
          {roomsEntry === "walk" && tool("walk", say("rooms.title"), () => wishes.open("rooms", "walk"))}
          {roomsEntry === "book" && tool("calendar", say("rooms.book"), () => wishes.open("rooms"))}
          {phone && tool("bell", say("activities.title"), () => wishes.open("activities"))}
          {tool("inTalk", say("menu.talks"), () => { wishes.open(null); wishes.openTool("talks"); })}
        </div>
      </section>
      <section className="f-menu-group" aria-label={say("menu.managementGroup")}>
        <div className="f-menu-links">
          {may.furnish && tool("furnish", say("furnish.title"), wishes.startFurnishing)}
          {may.invite && tool("add", say("invite.title"), () => wishes.open("invite"))}
          {may.runOffice && tool("office", say("office.run"), () => wishes.open("run"))}
          {may.lookAfterSystem && tool("screen", say("office.system"), wishes.lookAfterSystem)}
          {tool("help", say("menu.howItWorks"), () => wishes.open("help"))}
        </div>
      </section>
      {talk && <div className="f-menu-exit"><Button wide kind="danger" icon="leave"
        word={say(talk === "meeting" ? "meeting.leave" : "talk.leave")} onPress={() => { wishes.open(null); wishes.leaveTalk(); }} /></div>}
    </div>
  </Panel>;
}
