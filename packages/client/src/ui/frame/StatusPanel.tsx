import { PERSON_STATE_WORDS, Panel, StateIcon, type PersonState } from "../kit";
import { useWords } from "../words/useWords";
import { useFrame, useWishes } from "./frameContext";
import "./statusPicker.css";

const CHOICES = ["free", "busy", "meeting", "away", "lunch", "coffee", "soon", "restroom"] as const satisfies readonly PersonState[];
/** One press selects availability. Hover and keyboard focus expose the localized label. */
export function StatusPanel() {
  const say = useWords(), wishes = useWishes(), current = useFrame(state => state.me.state);
  return <Panel title={say("me.freeOrBusy")} onClose={() => wishes.open(null)}>
    <div className="f-status-picker" role="group" aria-label={say("me.freeOrBusy")}>
      {CHOICES.map(state => {
        const label = say(PERSON_STATE_WORDS[state]);
        return <button key={state} type="button" className="k-tool-button f-status-option" aria-label={label}
          aria-pressed={state === current}
          onClick={() => { wishes.setMyState(state); wishes.open(null); }}>
          <StateIcon state={state} />
        </button>;
      })}
    </div>
  </Panel>;
}
