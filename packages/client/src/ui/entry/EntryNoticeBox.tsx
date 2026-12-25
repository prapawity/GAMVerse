import { useEffect, useId, useRef, useState } from "react";
import { ENTRY_NOTICE_WORDS, NOTICE_BUTTONS, type EntryNotice } from "./entryNotice";

/** Stands at the top of the page, has the keyboard focus, and stays until the person presses OK. */
export function EntryNoticeBox({ notice, onClose }: { notice: EntryNotice; onClose(): void }) {
  const ref = useRef<HTMLElement>(null), id = useId();
  const [copied, setCopied] = useState<boolean | null>(null);
  const [what, next] = ENTRY_NOTICE_WORDS[notice.kind];
  useEffect(() => { setCopied(null); ref.current?.focus(); ref.current?.scrollIntoView({ block: "nearest" }); }, [notice]);
  const copy = (text: string) => { void Promise.resolve().then(() => navigator.clipboard.writeText(text)).then(() => setCopied(true), () => setCopied(false)); };
  return <section ref={ref} className="entry-notice" role="alert" tabIndex={-1} aria-labelledby={id}>
    <h2 id={id}>{notice.title ?? what}</h2>
    <p>{[next, notice.more].filter(Boolean).join(" ")}</p>
    {notice.copy && <p className="entry-copy">{notice.copy}</p>}
    {copied !== null && <p role="status">{copied ? NOTICE_BUTTONS.copied : NOTICE_BUTTONS.notCopied}</p>}
    <div className="entry-buttons">
      {notice.copy && <button type="button" className="is-main" onClick={() => copy(notice.copy!)}>{NOTICE_BUTTONS.copy}</button>}
      <button type="button" className={notice.copy ? undefined : "is-main"} onClick={onClose}>{NOTICE_BUTTONS.close}</button>
    </div>
  </section>;
}
