import type { SyntheticEvent } from "react";

/** Escape closes the dialog through its owner, and no key that is meant for the dialog walks or acts in the office. */
export const dialogEvents = (onClose?: () => void) => {
  const keep = (event: Pick<SyntheticEvent, "stopPropagation">) => event.stopPropagation();
  return {
    onCancel: (event: Pick<SyntheticEvent, "preventDefault" | "stopPropagation">) => {
      event.preventDefault();
      event.stopPropagation();
      onClose?.();
    },
    onKeyDown: (event: Pick<SyntheticEvent, "preventDefault" | "stopPropagation"> & { key?: string }) => {
      keep(event);
      // A second Escape can force the browser to close a busy dialog even after a prevented cancel event.
      if (!onClose && event.key === "Escape") event.preventDefault();
    },
    onKeyUp: keep,
  };
};
