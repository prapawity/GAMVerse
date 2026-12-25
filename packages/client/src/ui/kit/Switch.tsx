import { useWords } from "../words/useWords";
import { Slot } from "./Slot";

/** On or off, at once. It says the state in a word too, so nobody has to know what the shape means. */
export function Switch({ word, help, on, why, onChange }: { word: string; help?: string; on: boolean; why?: string; onChange(on: boolean): void }) {
  const say = useWords(), yes = say("settings.on"), no = say("settings.off");
  return <button type="button" className="k-switch" role="switch" aria-checked={on} aria-disabled={why ? true : undefined} onClick={why ? undefined : () => onChange(!on)}>
    <span className="k-words">{word}{(why ?? help) && <small>{why ?? help}</small>}</span><b aria-hidden="true"><Slot word={on ? yes : no} words={[yes, no]} /></b><span className="k-switch-track" aria-hidden="true" />
  </button>;
}
