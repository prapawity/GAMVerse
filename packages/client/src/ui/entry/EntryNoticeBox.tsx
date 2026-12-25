import { useEffect, useId, useRef } from "react";
import { Button } from "../kit";
import { useWords } from "../words/useWords";
import { noticeWords, type EntryNotice } from "./entryNotice";
import { useCopied } from "./useCopied";

/** Stands at the top of the page, has the keyboard focus, and stays until the person closes it. */
export function EntryNoticeBox({ notice, onClose }: { notice: EntryNotice; onClose(): void }) {
  const say = useWords(), ref = useRef<HTMLElement>(null), id = useId(), { copied, copy } = useCopied(notice);
  const [what, next] = noticeWords(say, notice.kind);
  useEffect(() => { ref.current?.focus(); ref.current?.scrollIntoView({ block: "nearest" }); }, [notice]);
  return <section ref={ref} className="e-notice" role="alert" tabIndex={-1} aria-labelledby={id}>
    <h2 id={id}>{notice.title ?? what}</h2>
    <p>{[next, notice.more].filter(Boolean).join(" ")}</p>
    {notice.copy && <p className="e-copy">{notice.copy}</p>}
    {copied !== null && <p role="status">{say(copied ? "notice.copied" : "notice.notCopied")}</p>}
    <div>
      {notice.copy && <Button kind="main" icon="copy" word={say("notice.copy")} onPress={() => copy(notice.copy!)} />}
      <Button kind={notice.copy ? "quiet" : "main"} word={say("notice.close")} onPress={onClose} />
    </div>
  </section>;
}
