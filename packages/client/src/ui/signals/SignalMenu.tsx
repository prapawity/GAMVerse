import { useId, useState, type ReactNode } from "react";
import type { GestureGroup, ThingGroup } from "@gammyverse/shared";
import { useShownSettings } from "../../settings/browserSettings";
import { Button, Choice } from "../kit";
import { useWords } from "../words/useWords";
import { useFrame, useRoom, useWishes } from "../frame/frameContext";
import { GESTURE_GROUPS, GESTURE_NAMES, THING_GROUPS, THING_NAMES, gestureChoices, thingChoices } from "./signalCatalog";
import { ThingPicture } from "./ThingPicture";
import "./signals.css";

type Part = "emoji" | "gestures" | "things";
/** Requests stay in this menu so a gesture can start again. The server owns what is actually shown. */
export function SignalMenu({ emoji }: { emoji: ReactNode }) {
  const say = useWords(), wishes = useWishes(), { language } = useShownSettings(), { phone, tight } = useRoom();
  const [part, setPart] = useState<Part>("emoji"), [gestures, setGestures] = useState<GestureGroup>("hello"), [things, setThings] = useState<ThingGroup>("drinks");
  const groupId = useId(), online = useFrame(state => state.line.state === "fine" || state.line.state === "weak"), why = online ? undefined : say("signals.offline");
  const groups = part === "gestures" ? GESTURE_GROUPS : THING_GROUPS, group = part === "gestures" ? gestures : things;
  const names = part === "gestures" ? GESTURE_NAMES : THING_NAMES;
  return <div className="signal-menu">
    <Choice<Part> look="tabs" name={say("signals.parts")} value={part} onChoose={setPart} answers={[{ value: "emoji", word: say("signals.emoji") }, { value: "gestures", word: say("signals.gestures") }, { value: "things", word: say("signals.things") }]} />
    {part === "emoji" ? emoji : <>
      <div className="signal-clears"><Button icon="close" word={say("signals.stop")} why={why} onPress={() => wishes.gesture("")} /><Button icon="hand" word={say("signals.putAway")} why={why} onPress={() => wishes.handThing("")} /></div>
      <label className="signal-group" htmlFor={groupId}>{say("signals.group")}<select id={groupId} value={group} onChange={event => part === "gestures" ? setGestures(event.target.value as GestureGroup) : setThings(event.target.value as ThingGroup)}>
        {groups.map(id => <option key={id} value={id}>{(names as Record<string, { th: string; en: string }>)[id][language]}</option>)}
      </select></label>
      <div className={`signal-grid${phone || tight ? " is-single" : ""}`}>
        {part === "gestures" ? gestureChoices(gestures).map(one => <Button key={one.id} icon="hand" word={one.name[language]} why={why} onPress={() => wishes.gesture(one.id)} />) :
          thingChoices(things).map(one => <Button key={one.id} word={one.name[language]} why={why} after={<ThingPicture id={one.id} />} onPress={() => wishes.handThing(one.id)} />)}
      </div>
    </>}
  </div>;
}
