import { useLayoutEffect, useRef, useState } from "react";
import { Button, Icon } from "../kit";
import { useWords } from "../words/useWords";
import { useMainPlace, useWishes } from "./frameContext";
import type { Appointment } from "./frameState";

type CopyState = "ready" | "copying" | "copied" | { text: string };

/** The action may stand in the fixed foot. Its text always belongs to the scrollable body. */
export function useBookingInvitation(booking: Appointment) {
  const say = useWords(), wishes = useWishes(), main = useMainPlace();
  const [state, setState] = useState<CopyState>("ready");
  const field = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const text = field.current;
    if (!text) return;
    text.focus({ preventScroll: true });
    text.select();
    // Scroll only the list or panel. Leave the bar, panel title and Close in place.
    const body = text.closest<HTMLElement>(".k-page, .k-panel-body");
    if (body) {
      const fieldBox = text.getBoundingClientRect(), visible = body.getBoundingClientRect();
      if (fieldBox.top < visible.top) body.scrollTop += fieldBox.top - visible.top;
      else if (fieldBox.bottom > visible.bottom) body.scrollTop += fieldBox.bottom - visible.bottom;
    }
  }, [state]);

  const copy = async () => {
    setState("copying");
    const text = await wishes.copyRoomLink(booking);
    setState(text === null ? "copied" : { text });
  };
  const button = <Button wide kind={main === "panel" ? "main" : "quiet"} icon="copy" word={say("rooms.copyInvitation")} busy={state === "copying"} onPress={copy} />;
  const notice = <div className="f-invitation">
    <span>{say("rooms.membersOnly")}</span>
    {state === "copied" && <strong role="status"><Icon name="tick" />{say("rooms.invitationCopied")}</strong>}
    {typeof state === "object" && <>
      <p role="alert"><Icon name="warn" />{say("rooms.copyByHand")}</p>
      <label>{say("rooms.invitation")}<span className="k-field"><textarea ref={field} rows={5} readOnly value={state.text} /></span></label>
    </>}
  </div>;
  return { button, notice };
}
