import { useEffect, useRef, useState } from "react";
import { BrandMark } from "./BrandMark";
import { SLOW_AFTER_MS } from "./entry/patientLoad";
import { WAIT_TEXT } from "./entry/waitText";

/** Blocks interaction while a screen's required request is in progress. Reloading and the keys of the browser still work. */
export function FullScreenLoading({ label }: { label: string }) {
  const overlay = useRef<HTMLDivElement>(null), [slow, setSlow] = useState(false);
  useEffect(() => { const timer = setTimeout(() => setSlow(true), SLOW_AFTER_MS); return () => clearTimeout(timer); }, []);
  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    overlay.current?.focus();
    return () => before?.focus();
  }, []);
  return <div ref={overlay} className="e-wait" role="status" aria-live="polite" aria-label={label} tabIndex={-1} onKeyDownCapture={(event) => { if (event.key === "Tab") event.preventDefault(); event.stopPropagation(); }}>
    <BrandMark /><p>{label}{slow && ` ${WAIT_TEXT.slow}`}</p><span className="k-loading" aria-hidden="true"><i /><i /><i /></span>
  </div>;
}
