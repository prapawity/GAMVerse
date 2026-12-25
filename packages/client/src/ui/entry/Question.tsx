import { useEffect, useRef } from "react";

type Props = { text: string; action: string; danger?: boolean; busy: boolean; busyLabel?: string; cancel?: string; onConfirm(): void; onCancel(): void };

/** The one way to ask before something that counts for other people. The safe answer has the focus. */
export function Question({ text, action, danger = false, busy, busyLabel = "Saving…", cancel = "Cancel", onConfirm, onCancel }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.querySelector("button")?.focus(); ref.current?.scrollIntoView({ block: "nearest" }); }, []);
  return <div ref={ref} className="entry-question" role="alertdialog" aria-label={text}>
    <p>{text}</p>
    <div className="entry-buttons"><button type="button" disabled={busy} onClick={onCancel}>{cancel}</button><button type="button" className={danger ? "is-danger" : "is-main"} disabled={busy} onClick={onConfirm}>{busy ? busyLabel : action}</button></div>
  </div>;
}
