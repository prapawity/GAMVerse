import { useEffect, useState } from "react";
import { Button } from "../kit";
import { useWords } from "../words/useWords";
import { officeIdDisplay, type OfficeIdCopyStatus } from "./officeIdentity";
import { IconButton } from "../kit/IconButton";
const COPY_FEEDBACK_MS = 4_000;
export function OfficeIdChip({ officeId, compact = false }: { officeId: string; compact?: boolean }) {
  const say = useWords(),
    display = officeIdDisplay(officeId),
    [status, setStatus] = useState<OfficeIdCopyStatus>("idle");
  useEffect(() => setStatus("idle"), [officeId]);
  useEffect(() => {
    if (status !== "copied") return;
    const timer = setTimeout(() => setStatus("idle"), COPY_FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [status, officeId]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(display.fullId);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  };
  return (
    <div className={`mw-copy-id${compact ? " is-compact" : ""}`} title={say("maint.officeId", { id: display.fullId })}>
      {compact ? <><code>{display.text}</code><IconButton icon="copy" word={say("maint.copyId", { id: display.fullId })} busy={false} onPress={() => void copy()} /></> : <Button
        icon="copy"
        word={say("maint.copyId", { id: display.text })}
        label={say("maint.copyId", { id: display.fullId })}
        onPress={() => void copy()}
      />}
      {status === "failed" && <code>{display.fullId}</code>}
      {status !== "idle" && (
        <p role="status">
          {say(status === "copied" ? "maint.copied" : "maint.copyFailed")}
        </p>
      )}
    </div>
  );
}
