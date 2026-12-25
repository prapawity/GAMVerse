import { useId, type ReactNode, type RefObject } from "react";
import { Button } from "../kit";
import { useWords } from "../words/useWords";
import { WorkspaceDialog } from "./WorkspaceDialog";

interface CalmDialogProps { title: string; sub?: string; width?: "narrow" | "usual" | "wide"; /** The buttons below; they stay in sight. */ foot?: ReactNode; children: ReactNode; initialFocusRef?: RefObject<HTMLElement | null>; /** Without it the window stays until something inside is pressed. */ onClose?(): void }
const stay = () => {};

/** A window over the office in the look of the panels: its name and "Close" on top, everything else below. */
export function CalmDialog({ title, sub, width = "usual", foot, children, initialFocusRef, onClose }: CalmDialogProps) {
  const say = useWords(), id = useId();
  return <WorkspaceDialog labelledBy={id} className={`calm-dialog is-${width}`} onClose={onClose ?? stay} initialFocusRef={initialFocusRef}>
    <header><h2 id={id}>{title}{sub && <small>{sub}</small>}</h2>{onClose && <Button icon="close" word={say("close")} onPress={onClose} />}</header>
    <div className="calm-dialog-body">{children}</div>
    {foot && <footer>{foot}</footer>}
  </WorkspaceDialog>;
}
