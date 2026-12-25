import { useEffect, useRef, useState } from "react";
import { BrandMark } from "./BrandMark";
import { SLOW_AFTER_MS } from "./entry/patientLoad";
import { WAIT_TEXT } from "./entry/waitText";

type FullScreenLoadingProps = {
  label?: string;
};

/** Blocks interaction while a screen's required request is in progress. Reloading and the keys of the browser still work. */
export function FullScreenLoading({ label = "Loading" }: FullScreenLoadingProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const [slow, setSlow] = useState(false);
  useEffect(() => { const timer = setTimeout(() => setSlow(true), SLOW_AFTER_MS); return () => clearTimeout(timer); }, []);

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    overlayRef.current?.focus();
    return () => previousFocus?.focus();
  }, []);

  return (
    <div ref={overlayRef} className="full-screen-loading" role="status" aria-live="polite" aria-label={label} tabIndex={-1} onKeyDownCapture={(event) => { if (event.key === "Tab") event.preventDefault(); event.stopPropagation(); }}>
      <div className="full-screen-loading-mark" aria-hidden="true">
        <span className="full-screen-loading-ring" />
        <BrandMark className="full-screen-loading-logo" />
      </div>
      <span className="full-screen-loading-label">{label}{slow && ` ${WAIT_TEXT.slow}`}</span>
    </div>
  );
}
