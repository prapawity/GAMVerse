import { useEffect, useRef } from "react";

type Props = { text: string; action: string; danger?: boolean; busy: boolean; busyLabel?: string; cancel?: string; onConfirm(): void; onCancel(): void };

type Button = { textContent: string | null; disabled: boolean };
/** The question takes the place of the button that asked. When it is gone, the keyboard goes on there and not at the top of the page. */
export const buttonAfterQuestion = <B extends Button>(buttons: B[], action: string): B | undefined => {
  const usable = buttons.filter((button) => !button.disabled);
  return usable.find((button) => button.textContent === action) ?? usable[0];
};

/** The one way to ask before something that counts for other people. The safe answer has the focus. */
export function Question({ text, action, danger = false, busy, busyLabel = "Saving…", cancel = "Cancel", onConfirm, onCancel }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const holder = ref.current?.parentElement;
    ref.current?.querySelector("button")?.focus();
    ref.current?.scrollIntoView({ block: "nearest" });
    return () => { if (holder && document.activeElement === document.body) buttonAfterQuestion([...holder.querySelectorAll("button")], action)?.focus(); };
  }, []);
  return <div ref={ref} className="entry-question" role="alertdialog" aria-label={text}>
    <p>{text}</p>
    <div className="entry-buttons"><button type="button" disabled={busy} onClick={onCancel}>{cancel}</button><button type="button" className={danger ? "is-danger" : "is-main"} disabled={busy} onClick={onConfirm}>{busy ? busyLabel : action}</button></div>
  </div>;
}
