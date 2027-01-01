import { useId, useRef, useState } from "react";
import { IconButton } from "../kit/IconButton";
import { useWords } from "../words/useWords";
import { Icon, useClosingPress, useOpened } from "../kit";
import { useFrame, useWishes } from "./frameContext";
import { requestScenePreload } from "../../world/controls/scenePreload";

type Tools = { viewPicker: boolean; weapons: boolean; followFacing: boolean | null };

export function MapTools(tools: Tools) {
  const say = useWords(), id = useId(), [expanded, setExpanded] = useState(false);
  const loading = useFrame(state => state.map.loading3d);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = () => { setExpanded(false); trigger.current?.focus({ preventScroll: true }); };
  return <div className="f-map-cluster" data-covers-map>
    <div className="f-map-capsule">
      <button ref={trigger} type="button" className="k-tool-button" aria-expanded={expanded}
        aria-busy={!expanded && loading || undefined} aria-label={say("map.tools")} aria-controls={expanded ? id : undefined}
        onClick={() => expanded ? close() : setExpanded(true)}>
        <Icon name={expanded ? "close" : "settings"} />
      </button>
    </div>
    <span className="k-heard-only" role="status">{loading ? say("map.loading3d") : ""}</span>
    {expanded && <MapControls id={id} {...tools} close={close} />}
  </div>;
}

function MapControls({ id, viewPicker, weapons, followFacing, close }: Tools & { id: string; close(): void }) {
  const say = useWords(), wishes = useWishes(), ref = useRef<HTMLDivElement>(null);
  useOpened(ref, close);
  useClosingPress(ref, close);
  return <div id={id} ref={ref} className="f-map-options" role="group" aria-label={say("map.tools")}>
    {viewPicker && <ViewPicker />}
    <div className="f-map-capsule f-map-navigation">
      <IconButton icon="pin" word={say("menu.backToMe")} onPress={() => wishes.backToMe()} />
      <IconButton icon="further" word={say("menu.further")} onPress={() => wishes.zoom(-1)} />
      <IconButton icon="closer" word={say("menu.closer")} onPress={() => wishes.zoom(1)} />
      {followFacing !== null && <button type="button" className="k-tool-button" aria-pressed={followFacing}
        aria-label={say("menu.behindMe")} onClick={() => wishes.turnWithMe(!followFacing)}>
        <Icon name="turn" /><span className="k-tool-hint" aria-hidden="true">{say("menu.behindMe")}</span>
      </button>}
      {weapons && <IconButton icon="sword" word={say("map.weapons")} onPress={() => { close(); wishes.openToys(); }} />}
    </div>
  </div>;
}

function ViewPicker() {
  const say = useWords(), wishes = useWishes(), map = useFrame(state => state.map);
  return <div className="f-map-capsule f-view-picker" role="group" aria-label={say("menu.viewGroup")}>
    <button type="button" className="k-tool-button" data-first-focus aria-pressed={map.view === "2d"} onClick={() => wishes.setView("2d")}>2D</button>
    {map.has3d && <>
      <button type="button" className="k-tool-button" aria-busy={map.loading3d || undefined} aria-pressed={map.view === "3d"} onPointerEnter={requestScenePreload} onFocus={requestScenePreload} onClick={() => wishes.setView("3d")}>3D</button>
      <button type="button" className="k-tool-button" aria-pressed={map.view === "eyes"}
        aria-label={say("menu.throughMyEyes")}
        onPointerEnter={requestScenePreload} onFocus={requestScenePreload}
        onClick={() => wishes.setView(map.view === "eyes" ? "3d" : "eyes")}>
        <Icon name="eye" /><span className="k-tool-hint" aria-hidden="true">{say("menu.throughMyEyes")}</span>
      </button>
    </>}
  </div>;
}
