import { useShownSettings } from "../../settings/browserSettings";
import { Button, Icon } from "../kit";
import { useWords } from "../words/useWords";
import { dockTools, phoneIdleDoor } from "./dockTools";
import { useFrame, useRoom, useWishes } from "./frameContext";
import { useBarStep, useCardStep, useSafePress } from "./frameSteps";

/** Travel stays in one row. A card or a bar action takes precedence over its shortcut. */
export function MapDock({ arrows, onShowArrows }: { arrows: boolean; onShowArrows(on: boolean): void }) {
  const say = useWords(), wishes = useWishes(), room = useRoom(), { phone } = room, { language } = useShownSettings();
  const open = useFrame(state => state.open), map = useFrame(state => state.map), me = useFrame(state => state.me);
  const matters = useFrame(state => state.matters), inTalk = useFrame(state => state.talk !== null);
  const card = useCardStep(), bar = useBarStep();
  const { desk, chair, above, toys } = dockTools({ me, open, map, matters, inTalk }, room, card, bar);
  const idle = !open && !card && !inTalk && bar?.id === "none";
  const door = idle && phone && !arrows && !toys ? phoneIdleDoor(bar) : null;
  const safely = useSafePress(door ?? "");
  const riding = chair?.state === "riding", compact = phone && (desk || toys || !!door);
  const short = compact && (language === "en" || toys || room.tight);
  const chairWord = say(riding ? "chair.walk" : "chair.roll");
  return <div className={`f-map-tools${compact ? " is-compact" : ""}${toys ? " has-view" : ""}`} role="group" aria-label={say("map.tools")} data-covers-map>
    {chair && <Button icon={riding ? "walk" : "chair"} word={short && !riding ? say("map.chairShort") : chairWord} label={chairWord}
      words={[say("chair.walk"), say(short ? "map.chairShort" : "chair.roll")]} why={chair.state === "unavailable" ? chair.why : undefined}
      onPress={() => wishes.setChairRide(!riding)} />}
    {phone && <button type="button" className="k-btn" data-owns-space aria-expanded={arrows} title={say("pad.floor")} onClick={() => onShowArrows(!arrows)}>
      <Icon name={arrows ? "close" : "walk"} />{say(arrows ? "pad.hide" : "pad.name")}
    </button>}
    {above && <Button icon="map" word={say(phone ? "map.aboveShort" : "menu.fromAbove")} label={say("menu.fromAbove")} onPress={() => wishes.setView("2d")} />}
    {toys && <Button icon="star" word={say("map.toys")} after={map.view === "eyes" && !phone && <kbd>B</kbd>} onPress={() => wishes.openToys()} />}
    {/* Anchor the desk at the right edge even when departure removes the chair. */}
    {door && <Button kind="main" icon={door === "desks" ? "desk" : "add"}
      word={say(door === "desks" ? "desk.chooseShort" : "invite.short")} label={say(door === "desks" ? "desk.choose" : "invite.title")}
      onPress={() => safely(() => wishes.open(door))} />}
    {desk && !door && <Button kind={idle && bar.main?.wish[0] === "goToMyDesk" ? "main" : "quiet"} icon="desk" word={say(short ? "map.deskShort" : "me.goToMyDesk")} label={say("me.goToMyDesk")}
      after={!phone && <kbd>H</kbd>} onPress={() => wishes.goToMyDesk()} />}
  </div>;
}
