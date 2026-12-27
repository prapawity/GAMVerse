import { useShortPhoneTalkTools } from "./useShortPhoneTalkTools";
import { phoneRoomsEntry } from "./roomEntry";
import { Children, type ReactElement, type ReactNode } from "react";
import { useWords } from "../words/useWords";
import { Button, Choice, Pages, Panel, Switch, type IconName } from "../kit";
import { useFrame, useRoom, useWishes } from "./frameContext";

function MenuItems({ scroll, children }: { scroll: boolean; children: ReactNode }) {
  return scroll ? <div className="f-phone-menu-items">{children}</div> : <Pages count="pages">{children}</Pages>;
}

/** Every tool that is not needed all the time has its home here. A tool without the right for it is not shown. */
export function MenuPanel() {
  const say = useWords(), wishes = useWishes(), { phone, low, tight } = useRoom(), may = useFrame((state) => state.may), { view, has3d, behindMe } = useFrame((state) => state.map), inTalk = useFrame((state) => state.talk !== null);
  const talkTools = useShortPhoneTalkTools();
  const places = useFrame((state) => state.places), roomsEntry = phoneRoomsEntry(phone, places);
  const me = useFrame(state => state.me);
  const hasDeskReturn = me.hasDesk && !me.atDesk;
  const deskInHeader = phone && low && !tight;
  const tool = (icon: IconName, word: string, onPress: () => void, shortcut?: string) => <Button wide="start" icon={icon} word={word} after={!phone && shortcut ? <kbd>{shortcut}</kbd> : undefined} onPress={onPress} />;
  // Large letters: the group is longer than a page, so its tools turn the page one by one.
  const group = (title: string, part: ReactElement<{ children: ReactNode }>): ReactNode => {
    const [first, ...rest] = Children.toArray(part.props.children), alone = low || tight;
    return [<section key={title} className="f-group"><h3>{title}</h3>{alone ? first : part}</section>, ...(alone ? rest : [])];
  };
  return <Panel title={say("rail.menu")} beside={hasDeskReturn && deskInHeader ? <Button icon="desk" word={say("me.goToMyDesk")} onPress={() => wishes.goToMyDesk()} /> : undefined} onClose={() => wishes.open(null)}><MenuItems scroll={talkTools !== null}>
    {hasDeskReturn && !deskInHeader && tool("desk", say("me.goToMyDesk"), wishes.goToMyDesk, "H")}
    {roomsEntry === "walk" && tool("walk", say("rooms.title"), () => wishes.open("rooms", "walk"))}
    {group(say("menu.lookAround"), <>
      {tool("map", say("menu.wholeMap"), () => { wishes.open(null); wishes.showWholeMap(true); }, "M")}
      {has3d && <Choice<"2d" | "3d"> look="short" name={say("menu.lookAround")} value={view === "2d" ? "2d" : "3d"} onChoose={wishes.setView} answers={[{ value: "2d", word: say("menu.fromAbove") }, { value: "3d", word: say("menu.aroundMe") }]} />}
      {has3d && tool("eye", say(view === "eyes" ? "menu.aroundMe" : "menu.throughMyEyes"), () => wishes.setView(view === "eyes" ? "3d" : "eyes"))}
      <div className="f-two"><Button icon="closer" word={say("menu.closer")} onPress={() => wishes.zoom(1)} /><Button icon="further" word={say("menu.further")} onPress={() => wishes.zoom(-1)} /></div>
      {tool("pin", say("menu.backToMe"), wishes.backToMe, "F")}
      {behindMe !== null && <Switch word={say("menu.behindMe")} on={behindMe} onChange={wishes.turnWithMe} />}
    </>)}
    {group(say("menu.goAndDo"), <>
      {tool("clock", say("menu.today"), () => wishes.open("today"))}
      {tool("bell", say("menu.missed"), () => wishes.open("missed"))}
      {roomsEntry === "book" && tool("calendar", say("rooms.title"), () => wishes.open("rooms"))}
      {tool("inTalk", say("menu.talks"), () => wishes.openTool("talks"))}
      {!inTalk && tool("react", say("react"), () => wishes.open("react"))}
      {may.furnish && tool("furnish", say("furnish.title"), wishes.startFurnishing)}
      {may.invite && tool("add", say("invite.title"), () => wishes.open("invite"))}
      {may.runOffice && tool("office", say("office.run"), () => wishes.open("run"))}
    </>)}
    {talkTools}
    {group(say("menu.settingsAndLeaving"), <>
      {tool("settings", say("settings"), () => wishes.open("settings"))}
      {tool("help", say("menu.howItWorks"), () => wishes.open("help"))}
      {may.lookAfterSystem && tool("screen", say("office.system"), wishes.lookAfterSystem)}
      {tool("leave", say("menu.leaveOffice"), () => wishes.open("leave"))}
    </>)}
  </MenuItems></Panel>;
}
