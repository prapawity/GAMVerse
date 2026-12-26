import { sayNow } from "../words/sayNow";

const orSomebody = (person: string | null): string => person || sayNow("editor.somebody");
/** Everything the two editors say about saving, leaving and other people, in the language of this moment (words/table/editing.ts). */
export const EDITOR_WORDS = {
  get openChanged() { return sayNow("editor.openChanged"); },
  get layoutChanged() { return sayNow("editor.layoutChanged"); },
  get offline() { return sayNow("editor.offline"); },
  get offlineAgain() { return sayNow("editor.offlineAgain"); },
  get noAnswer() { return sayNow("editor.noAnswer"); },
  get tooFast() { return sayNow("editor.tooFast"); },
  get saving() { return sayNow("editor.saving"); },
  get roomSaved() { return sayNow("editor.roomSaved"); },
  get mapSaved() { return sayNow("editor.mapSaved"); },
  get notSaved() { return sayNow("editor.notSaved"); },
  get nothingNew() { return sayNow("editor.nothingNew"); },
  get join() { return sayNow("editor.join"); },
  get keepMine() { return sayNow("editor.keepMine"); },
  get joined() { return sayNow("editor.joined"); },
  get keptAside() { return sayNow("editor.keptAside"); },
  get keepFailed() { return sayNow("editor.keepFailed"); },
  get goOn() { return sayNow("editor.goOn"); },
  get doNotKeep() { return sayNow("editor.doNotKeep"); },
  get storedTitle() { return sayNow("editor.storedTitle"); },
  get storedGoOn() { return sayNow("editor.storedGoOn"); },
  get storedDrop() { return sayNow("editor.storedDrop"); },
  get lineLost() { return sayNow("editor.lineLost"); },
  get rightsLost() { return sayNow("editor.rightsLost"); },
  get switchedTo3d() { return sayNow("editor.switchedTo3d"); },
  get tryAgain() { return sayNow("tryAgain"); }, get undo() { return sayNow("undo"); }, get redo() { return sayNow("redo"); },
  refused: (reason: string) => sayNow("editor.refused", { reason }),
  keptTheirs: (names: string, people: string) => sayNow("editor.keptTheirs", { names, people: orSomebody(people) }),
  conflict: (person: string | null) => sayNow("editor.conflict", { person: orSomebody(person) }),
  joinedWithout: (names: string, person: string | null) => sayNow("editor.joinedWithout", { names, person: orSomebody(person) }),
  leaveTitle: { get props() { return sayNow("editor.leaveRoom"); }, get map() { return sayNow("editor.leaveMap"); } },
  leaveText: (what: string) => sayNow("editor.leaveText", { what }),
  save: { get props() { return sayNow("furnish.save"); }, get map() { return sayNow("editor.saveMap"); } },
  storedText: (when: string, what: string) => sayNow("editor.storedText", { when, what }),
  editorBusy: (person: string) => sayNow("editor.editorBusy", { person }),
  lockLost: (person: string) => sayNow("editor.lockLost", { person }),
};

/** "A, B and C"; long lists end with a number, so that a sentence stays a sentence. */
export function listNames(names: readonly string[], shown = 3): string {
  const counted = new Map<string, number>();
  for (const name of names) counted.set(name, (counted.get(name) ?? 0) + 1);
  const parts = [...counted].map(([name, number]) => (number === 1 ? name : sayNow("editor.times", { name, number })));
  const visible = parts.length > shown + 1 ? [...parts.slice(0, shown), sayNow("editor.more", { number: parts.length - shown })] : parts;
  return visible.length < 2 ? visible.join("") : sayNow("editor.and", { first: visible.slice(0, -1).join(", "), last: visible.at(-1)! });
}
