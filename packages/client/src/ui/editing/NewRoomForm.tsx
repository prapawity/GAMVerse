import { useState } from "react";
import { ROOM_PROP_CATALOG, ROOM_WALL_FINISHES, ROOM_WALL_MODEL_ASSETS, WALL_LOOKS, type RoomLayout, type RoomLayoutZoneKind, type RoomWallFinish } from "@gammyverse/shared";
import { personSettings } from "../../settings/browserSettings";
import { speak } from "../frame/said";
import { Button, Choice, Icon, Switch, TextField } from "../kit";
import { IconButton } from "../kit/IconButton";
import { thingName } from "../office/thingNames";
import { PropThumbnail } from "../PropThumbnail";
import { useWords } from "../words/useWords";
import { doorReach, MODEL_WALL, PAINTED_WALL, roomProblems, withDoors } from "./newRoom";
import { buildRoom, freeDoorPlace, SIDES, type RoomPlan } from "./roomDraft";

const NAME_LETTERS = 32, DOOR_COUNTS = [1, 2, 3, 4], DOOR_STEP_M = 0.5;
const KINDS: readonly RoomLayoutZoneKind[] = ["meeting", "private", "restroom", "place"];
const WALL_MODELS = ROOM_WALL_MODEL_ASSETS.flatMap((asset) => ROOM_PROP_CATALOG.find((item) => item.asset === asset) ?? []);

interface NewRoomFormProps { layout: RoomLayout; map: { width: number; depth: number }; plan: RoomPlan; onPlan(plan: RoomPlan): void; onBuild(layout: RoomLayout, id: string): void; onClose(): void }

/** What the room that was just drawn should be. It is built only when everything fits. */
export function NewRoomForm({ layout, map, plan, onPlan, onBuild, onClose }: NewRoomFormProps) {
  const say = useWords(), [noPlace, setNoPlace] = useState(false), problems = roomProblems(layout, plan, map), { entrance, wall } = plan, reach = doorReach(plan), language = personSettings.shown().language;
  const change = (part: Partial<RoomPlan>) => { setNoPlace(false); onPlan({ ...plan, ...part }); };
  const enter = (part: Partial<RoomPlan["entrance"]>) => change({ entrance: { ...entrance, ...part } });
  const moveDoor = () => {
    const place = freeDoorPlace(layout, plan);
    if (place) enter({ side: place.side, count: 1, offsets: [place.offset] });
    setNoPlace(!place);
  };
  const build = () => { const id = crypto.randomUUID(); onBuild(buildRoom(layout, plan, id), id); };
  const model = "asset" in wall ? WALL_MODELS.find((item) => item.asset === wall.asset) : undefined;
  return <section className="k-card editor-side" aria-labelledby="new-room-title">
    <header><h2 id="new-room-title">{say("room.title", { width: plan.area.width, depth: plan.area.depth })}</h2><IconButton icon="close" word={say("close")} onPress={onClose} /></header>
    <div className="editor-side-body">
      <Choice nameShown look="short" name={say("room.kind")} value={plan.kind} answers={KINDS.map((value) => ({ value, word: say(`room.kind.${value}`) }))} onChoose={(kind) => change({ kind })} />
      <p>{say(`room.help.${plan.kind}`)}</p>
      {(plan.kind === "meeting" || plan.kind === "place") && <TextField label={say("room.name")} value={plan.name} maxLength={NAME_LETTERS} onChange={(name) => change({ name })} />}
      <Switch word={say("room.walls")} help={plan.enclosed ? undefined : say("room.wallsNone")} on={plan.enclosed} onChange={(enclosed) => change({ enclosed })} />
      {plan.enclosed && <>
        <Choice nameShown look="short" name={say("room.side")} value={entrance.side} answers={SIDES.map((value) => ({ value, word: say(`room.${value}`) }))} onChoose={(side) => change(withDoors(plan, { side }))} />
        <Choice nameShown look="short" name={say("room.entrance")} value={entrance.kind} answers={[{ value: "door", word: say("room.door") }, { value: "opening", word: say("room.gap") }]} onChoose={(kind) => change(withDoors({ ...plan, entrance: { ...entrance, kind } }, kind === "opening" ? { leaves: 1 } : {}))} />
        <Choice nameShown look="short" name={say("room.count")} value={entrance.count} answers={DOOR_COUNTS.map((value) => ({ value, word: String(value) }))} onChoose={(count) => change(withDoors(plan, { count }))} />
        {entrance.kind === "door" && <>
          <Choice nameShown look="short" name={say("room.leaves")} value={entrance.leaves} answers={[{ value: 1, word: say("room.single") }, { value: 2, word: say("room.double") }]} onChoose={(leaves) => change(withDoors(plan, { leaves: leaves === 2 ? 2 : 1 }))} />
          <Choice nameShown look="short" name={say("room.frame")} value={entrance.framed ? "model" : "plain"} answers={[{ value: "plain", word: say("room.framePlain") }, { value: "model", word: say("room.frameModel") }]} onChoose={(frame) => enter({ framed: frame === "model" })} />
        </>}
        {entrance.offsets.slice(0, entrance.count).map((offset, at) => { const place = Math.max(-reach, Math.min(reach, offset)); return <label key={at} className="editor-slide"><span>{say("room.doorAt", { number: at + 1 })}</span>
          <input type="range" min={-reach} max={reach} step={DOOR_STEP_M} value={place} onChange={(event) => enter({ offsets: entrance.offsets.map((other, index) => index === at ? Number(event.target.value) : other) })} />
          <small>{say("room.fromMiddle", { metres: place.toFixed(1) })}</small></label>; })}
        <Choice nameShown look="short" name={say("room.wallKind")} value={"asset" in wall ? "model" : "painted"} answers={[{ value: "painted", word: say("room.painted") }, { value: "model", word: say("room.model") }]} onChoose={(kind) => change({ wall: kind === "model" ? MODEL_WALL : PAINTED_WALL })} />
        {"asset" in wall ? <>
          <label className="editor-pick"><span>{say("room.wallModel")}</span><select value={wall.asset} onChange={(event) => change({ wall: { asset: event.target.value } })}>{WALL_MODELS.map((item) => <option key={item.asset} value={item.asset}>{thingName(item, language)}</option>)}</select></label>
          {model && <div className="editor-wall-picture"><PropThumbnail item={model} preview={model.preview} /></div>}
        </> : <>
          <label className="editor-pick"><span>{say("room.finish")}</span><select value={wall.finish} onChange={(event) => change({ wall: { ...wall, finish: event.target.value as RoomWallFinish } })}>{ROOM_WALL_FINISHES.map((finish) => <option key={finish} value={finish}>{WALL_LOOKS[finish].name[language]}</option>)}</select></label>
          <label className="editor-pick"><span>{say("room.color")}</span><input type="color" value={wall.color} onChange={(event) => change({ wall: { ...wall, color: event.target.value } })} /></label>
        </>}
      </>}
    </div>
    <footer>
      {problems.map(({ said, door }) => <p key={said[0]} className="k-problem" role="alert"><Icon name="warn" /><span>{speak(say, said)}</span>{door && <Button icon="turn" word={say("editor.moveDoor")} onPress={moveDoor} />}</p>)}
      {noPlace && <p className="k-problem" role="alert"><Icon name="warn" /><span>{say("room.noDoorPlace")}</span></p>}
      <Button wide kind="main" icon="tick" word={say("room.build")} stopped={problems.length > 0} onPress={build} />
    </footer>
  </section>;
}
