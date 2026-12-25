/** Everything the two editors say about saving, leaving and other people. English today; the Thai and English table can take it from here. */
export const EDITOR_WORDS = {
  offline: "Not saved yet: the internet is off. Your work is still here.",
  offlineAgain: "It is saved by itself when the internet is back.",
  noAnswer: "Not saved yet: the office did not answer. Your work is still here.",
  tooFast: "Not saved yet: too many saves in a short time. Wait a few seconds. Your work is still here.",
  refused: (reason: string) => `Not saved yet. ${reason}`,
  tryAgain: "Try again",
  saving: "Saving…",
  roomSaved: "Room saved.",
  mapSaved: "Map saved.",
  notSaved: "Not saved yet.",
  nothingNew: "Nothing changed yet.",
  keptTheirs: (names: string, people: string) => `${people || "Somebody"} changed ${names} before you. We kept their change, and saved the rest of yours.`,

  conflict: (person: string | null) => `${person ?? "Somebody"} changed the map before you saved. Your work is safe.`,
  join: "Join it with the newest",
  keepMine: "Keep mine as another version",
  joined: "Joined with the newest map. Look at it, then press Save.",
  joinedWithout: (names: string, person: string | null) => `Joined with the newest map. ${person ?? "Somebody"} also changed ${names}, so the newest stands there. Your own map is kept under Manage office, Earlier versions. Look at it, then press Save.`,
  keptAside: "Your map is kept under Manage office, Earlier versions. You see the newest map now.",
  keepFailed: "Your map could not be kept yet. It is still here. Try again.",

  leaveTitle: { props: "Keep the room like this?", map: "Keep the map like this?" },
  leaveText: (what: string) => `Not saved yet: ${what}.`,
  save: { props: "Save the room", map: "Save the map" },
  goOn: "Go on",
  doNotKeep: "Do not keep",

  storedTitle: "Your work from last time is still here",
  storedText: (when: string, what: string) => `It was not saved on ${when}: ${what}.`,
  storedGoOn: "Go on with it",
  storedDrop: "Do not keep it",

  editorBusy: (person: string) => `${person} is editing the map now.`,
  lockLost: (person: string) => `${person} is editing the map now. Your work is still here, and you can still save it.`,
  lineLost: "The connection is lost. Your work is still here.",
  rightsLost: "You can no longer edit here. Your unsaved work is kept in this browser.",
  switchedTo3d: "Editing the map uses the 3D view. We switched for you.",
  undo: "Undo",
  redo: "Redo",
} as const;

/** "A, B and C"; long lists end with a number, so that a sentence stays a sentence. */
export function listNames(names: readonly string[], shown = 3): string {
  const counted = new Map<string, number>();
  for (const name of names) counted.set(name, (counted.get(name) ?? 0) + 1);
  const parts = [...counted].map(([name, count]) => (count === 1 ? name : `${name} (${count} times)`));
  const visible = parts.length > shown + 1 ? [...parts.slice(0, shown), `${parts.length - shown} more`] : parts;
  return visible.length < 2 ? visible.join("") : `${visible.slice(0, -1).join(", ")} and ${visible.at(-1)}`;
}
