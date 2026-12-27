import { useRef } from "react";
import { EntryProblem } from "../entry/EntryPage";
import { Button } from "../kit";
import { useWords } from "../words/useWords";
import { CalmDialog } from "./CalmDialog";
import type { SignOutSnapshot } from "./signOutConfirmation";

export type SignOutDialogProps = { state: SignOutSnapshot; onCancel(): void; onConfirm(): void };
/** The answer that changes nothing has the focus. */
export function SignOutDialog({ state, onCancel, onConfirm }: SignOutDialogProps) {
  const say = useWords(), stay = useRef<HTMLButtonElement>(null);
  return <CalmDialog title={say("signOut.ask")} width="narrow" variant="account-detail" onClose={state.pending ? undefined : onCancel} initialFocusRef={stay}>
    <p>{say("signOut.text")}</p>
    {state.error && <EntryProblem text={state.error} />}
    <div className="k-answers"><Button buttonRef={stay} word={say("cancel")} busy={state.pending} onPress={onCancel} /><Button kind="danger" word={say(state.pending ? "signOut.busy" : "settings.signOut")} busy={state.pending} onPress={onConfirm} /></div>
  </CalmDialog>;
}
