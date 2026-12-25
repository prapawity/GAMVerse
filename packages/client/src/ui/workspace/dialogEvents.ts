import type { SyntheticEvent } from "react";

/** Escape closes the dialog through its owner, and no key that is meant for the dialog walks or acts in the office. */
export const dialogEvents = (onClose: () => void) => {
  const keep = (event: Pick<SyntheticEvent, "stopPropagation">) => event.stopPropagation();
  return { onCancel: (event: Pick<SyntheticEvent, "preventDefault" | "stopPropagation">) => { event.preventDefault(); event.stopPropagation(); onClose(); }, onKeyDown: keep, onKeyUp: keep };
};
