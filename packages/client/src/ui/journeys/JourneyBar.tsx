import { JOURNEY_WORDS } from "@gammyverse/shared";
import { journeyLine, type JourneyLine, type JourneyLineState } from "./journeyLine";
import "./journeyBar.css";

export type JourneyBarProps = JourneyLineState & {
  disabled: boolean;
  onAct(act: NonNullable<JourneyLine["button"]>["act"]): void;
  onClose(what: NonNullable<JourneyLine["close"]>): void;
};

/** Says where the own walk leads and how it ended. The same in the 2D and the 3D view. */
export function JourneyBar({ disabled, onAct, onClose, ...state }: JourneyBarProps) {
  const content = journeyLine(state);
  const { button = null, close = null } = content ?? {};
  // The empty line stays on the page: screen readers only read out changes of a line that they know.
  return <div className={`journey-bar${content ? "" : " is-empty"}`}>
    <span role="status">{content?.sentence}</span>
    {button && <button type="button" className={`is-${button.act}`} disabled={disabled} onClick={() => onAct(button.act)}>{button.label}</button>}
    {close && <button type="button" onClick={() => onClose(close)}>{JOURNEY_WORDS.close}</button>}
  </div>;
}
