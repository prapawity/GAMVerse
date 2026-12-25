/** Ctrl, Cmd or Alt with a letter belongs to the browser or to undo and redo. The one-letter keys of the office must not answer it. */
export const isKeyChord = (event: Partial<Pick<KeyboardEvent, "ctrlKey" | "metaKey" | "altKey">>) => Boolean(event.ctrlKey || event.metaKey || event.altKey);

/** While Cmd is down a Mac does not report that other keys are released, so a held walking key has to be let go when it goes down. */
export const isChordKey = (code: string) => /^(?:Meta|Control|Alt|OS)(?:Left|Right)?$/.test(code);
