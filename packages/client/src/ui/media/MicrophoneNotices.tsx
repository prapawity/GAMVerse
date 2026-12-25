import { useSyncExternalStore } from "react";
import { useWords } from "../words/useWords";
import type { Say } from "../words/words";
import type { MicrophoneCare } from "./microphoneCare";
import { microphoneNotice, type MicrophoneAct, type MicrophoneNotice } from "./microphoneNotice";
import "./MicrophoneNotices.css";

export interface MicrophoneActions {
  turnOn(): void;
  /** Uses another microphone. It does not switch it on. */
  use(deviceId: string): Promise<void>;
  openSettings(): void;
}

function sentence(say: Say, { text, name }: MicrophoneNotice): string {
  if (text !== "sound.found" && text !== "sound.foundOff") return say(text as "sound.silent");
  return say(text, { name: name || say("sound.unnamed") });
}

/** What is wrong with my microphone right now, and the one press that helps. It stays until it is solved. */
export function MicrophoneNotices({ care, actions }: { care: MicrophoneCare; actions: MicrophoneActions }) {
  const say = useWords(), facts = useSyncExternalStore(care.subscribe, care.facts), notice = microphoneNotice(facts);
  if (!notice) return null;
  const run: Record<MicrophoneAct, () => void> = {
    turnOn: actions.turnOn,
    turnOnWith: () => void useFound().then(actions.turnOn, () => undefined),
    use: () => void useFound().catch(() => undefined),
    choose: actions.openSettings,
    leaveOff: () => care.pressedOff(),
    keepOther: () => { care.endOffer(); if (facts.stopped) care.pressedOff(); },
  };
  const useFound = async () => {
    const id = facts.found?.id;
    if (!id) return;
    try { await actions.use(id); }
    catch (cause) { console.warn("Could not use the new microphone.", cause); actions.openSettings(); throw cause; }
    finally { care.endOffer(); }
  };
  return <div className="office-context-notice is-microphone" role="status">
    <span>{sentence(say, notice)}</span>
    {notice.acts.map(({ act, word }) => <button key={act} type="button" onClick={run[act]}>{say(word as "sound.turnOn")}</button>)}
  </div>;
}

