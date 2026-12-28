import { OfficeMiniMap } from "./OfficeMiniMap";
import { IconButton } from "../kit/IconButton";
import { MapTools } from "./MapControls";
import { Button, Icon } from "../kit";
import { useWords } from "../words/useWords";
import { dockTools, idleDoor } from "./dockTools";
import { useFrame, useRoom, useWishes } from "./frameContext";
import { useBarStep, useCardStep, useSafePress } from "./frameSteps";

/** Travel actions sit above the camera controls. A card or a bar action takes precedence over its shortcut. */
export function MapDock({ arrows, onShowArrows }: { arrows: boolean; onShowArrows(on: boolean): void }) {
  const say = useWords(), wishes = useWishes(), room = useRoom(), { phone } = room;
  const open = useFrame(state => state.open), map = useFrame(state => state.map), me = useFrame(state => state.me);
  const matters = useFrame(state => state.matters), inTalk = useFrame(state => state.talk !== null);
  const card = useCardStep(), bar = useBarStep();
  const { viewPicker, weapons, followFacing } = dockTools({ me, open, map, matters, inTalk }, room, card, bar);
  const idle = !open && !card && !inTalk && bar?.id === "none";
  const door = idle && phone && !arrows && !weapons ? idleDoor(bar) : null;
  const safely = useSafePress(door ?? "");
  return <div className="f-map-row">
    {phone && <div className="f-map-tools" data-covers-map>
      {phone && <button type="button" className="k-btn" data-owns-space aria-expanded={arrows} data-tooltip={say("pad.floor")} onClick={() => onShowArrows(!arrows)}>
        <Icon name={arrows ? "close" : "walk"} />{say(arrows ? "pad.hide" : "pad.name")}
      </button>}
      {door && <Button kind="main" icon="add"
        word={say("invite.short")} label={say("invite.title")}
        onPress={() => safely(() => wishes.open(door))} />}
    </div>}
    <MapTools viewPicker={viewPicker} weapons={weapons} followFacing={followFacing} />
    <div className="f-mini-slot" data-covers-map>
      {!phone && <OfficeMiniMap />}
      <IconButton icon="map" word={say("menu.wholeMap")} onPress={() => { wishes.open(null); wishes.showWholeMap(true); }} />
    </div>
  </div>;
}
