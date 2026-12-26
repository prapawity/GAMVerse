import { EDITOR_WORDS } from "./editorWords";

/** Retry once when desk ownership changed during the read; never fetch after its scope ended. */
const EDITOR_READ_ATTEMPTS = 2;
export class EditorSourceChangedError extends Error {
  constructor() { super(EDITOR_WORDS.openChanged); this.name = "EditorSourceChangedError"; }
}
export async function readAcceptedEditorSource<Source>({ read, current, accept }: {
  read(): Promise<Source>; current(): boolean; accept(source: Source): boolean;
}): Promise<Source | null> {
  for (let attempt = 0; attempt < EDITOR_READ_ATTEMPTS; attempt += 1) {
    if (!current()) return null;
    const source = await read();
    if (!current()) return null;
    if (accept(source)) return source;
  }
  if (!current()) return null;
  throw new EditorSourceChangedError();
}
