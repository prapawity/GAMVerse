/** A pad button releases only the direction it pressed. Losing capture, blur
 * and unmount may all report the end of the same press. */
export function walkKey(keys: Set<string>, code: string, onChange: () => void) {
  let held = false;
  return {
    press() {
      if (keys.has(code)) return;
      held = true;
      keys.add(code);
      onChange();
    },
    release() {
      if (!held) return;
      held = false;
      if (keys.delete(code)) onChange();
    },
  };
}
