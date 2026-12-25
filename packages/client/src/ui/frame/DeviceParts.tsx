import { useRef } from "react";
import { Icon, type IconName } from "../kit";
import { useWords } from "../words/useWords";
import type { DeviceChoice } from "./frameState";
import { LEVEL_BOXES, LEVEL_KEPT_MS, levelBoxes, levelWord } from "./soundLevel";

/** The list of the computer itself: it can be read out, searched by typing, and used with one thumb on a phone. */
export function DeviceSelect({ icon, name, none, choices, chosen, onChoose }: { icon: IconName; name: string; /** Why the list is empty. */ none?: string; choices: readonly DeviceChoice[]; chosen: string; onChoose(id: string): void }) {
  const say = useWords();
  return <label className="f-device"><span className="k-choice-name">{name}</span><span className="k-field"><Icon name={icon} /><select value={chosen} onChange={(event) => onChoose(event.target.value)}>{choices.length === 0 && <option value="">{none ?? say("settings.noDevice")}</option>}{choices.map((choice) => <option key={choice.id} value={choice.id}>{choice.name}</option>)}</select><Icon name="down" /></span></label>;
}

/** How loud the mic hears me, in boxes and in a word. level: 0 to 1. */
export function LevelMeter({ level }: { level: number }) {
  const say = useWords(), boxes = levelBoxes(level), loudest = useRef<{ level: number; atMs: number }[]>([]), nowMs = performance.now();
  loudest.current = [...loudest.current.filter((moment) => nowMs - moment.atMs < LEVEL_KEPT_MS), { level, atMs: nowMs }];
  const word = levelWord(Math.max(...loudest.current.map((moment) => moment.level)));
  return <div className="f-meter"><span>{say("settings.saySomething")}</span><span className="f-meter-boxes" role="meter" aria-label={say("settings.mic")} aria-valuemin={0} aria-valuemax={LEVEL_BOXES} aria-valuenow={boxes}>{Array.from({ length: LEVEL_BOXES }, (_, at) => <i key={at} className={at < boxes ? "is-on" : ""} />)}</span><strong>{say(word)}</strong></div>;
}
