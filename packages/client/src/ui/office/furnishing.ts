import { PROP_SETS, ROOM_PROP_CATALOG, isTemplatePropAsset, type RoomLayoutProp } from "@gammyverse/shared";
import { hasGeneratedArt } from "../../assets/generatedArt";
import type { Furnish, Thing } from "../frame";
import type { Said } from "../frame/said";
import type { InHand } from "../editing/placeSet";
import type { WordKey } from "../words/words";
import type { Language } from "../../settings/personSettings";
import { searchWords, setName, thingName } from "./thingNames";

/** The kinds in the order in which they stand, with the groups of the catalog that belong to each. */
export const KINDS = [
  { id: "desks", word: "editor.kind.desks", groups: ["Desks & meeting", "Office", "Meeting", "Town Hall"] }, { id: "seats", word: "editor.kind.seats", groups: ["Chairs & sofas", "Seating"] },
  { id: "sets", word: "editor.kind.sets", groups: [] }, { id: "shelves", word: "editor.kind.shelves", groups: ["Shelves & storage", "Storage"] },
  { id: "equipment", word: "editor.kind.equipment", groups: ["Office equipment", "Tech"] }, { id: "plants", word: "editor.kind.plants", groups: ["Indoor plants", "Plants", "Outdoor"] },
  { id: "lights", word: "editor.kind.lights", groups: ["Lamps & lights", "Lighting"] }, { id: "rugs", word: "editor.kind.rugs", groups: ["Rugs & mats"] },
  { id: "pictures", word: "editor.kind.pictures", groups: ["On the wall", "Wall décor", "Roads · Signs"] }, { id: "windows", word: "editor.kind.windows", groups: ["Windows & curtains"] },
  { id: "dividers", word: "editor.kind.dividers", groups: ["Dividers & structure", "Restroom"] }, { id: "kitchen", word: "editor.kind.kitchen", groups: ["Kitchen & café", "Kitchen", "Café"] },
  { id: "food", word: "editor.kind.food", groups: ["Food & drinks"] }, { id: "small", word: "editor.kind.small", groups: ["Small things", "Decor"] },
  { id: "home", word: "editor.kind.home", groups: ["Home & rest", "Bedroom", "Living room", "Bathroom"] }, { id: "games", word: "editor.kind.games", groups: ["Games & music", "Games and sport", "Sci-fi"] },
  { id: "parties", word: "editor.kind.parties", groups: ["Parties & seasons"] }, { id: "all", word: "editor.kind.all", groups: [] },
] as const satisfies readonly { id: string; word: WordKey; groups: readonly string[] }[];
export const FIRST_KIND = "desks";
const SET = "set:";
export const setOfThing = (id: string): string | null => id.startsWith(SET) ? id.slice(SET.length) : null;
/** The thing that shows what a set is: its first one. */
export const pictureAsset = (id: string): string => { const set = setOfThing(id); return set === null ? id : PROP_SETS.find((one) => one.id === set)?.items[0]?.asset ?? id; };

const OFFERED = ROOM_PROP_CATALOG.filter((item) => isTemplatePropAsset(item.asset) && item.editorRole !== "map-component" && item.editorRole !== "building-prefab" && item.editorRole !== "building-component" && hasGeneratedArt(item));

type Item = (typeof OFFERED)[number];
/** One thing in all its colours: "Task chair, teal" and "Task chair, navy" are one line of the list. */
export interface Family { readonly items: readonly Item[] }
const plainName = ({ label }: Item) => label.replace(/, [^,]+$/, "");
function familiesOf(items: readonly Item[]): readonly Family[] {
  const found = new Map<string, Item[]>();
  for (const item of items) {
    // Only a name that ends with ", colour" and an id that ends with "-colour" mean the same thing again; other sizes are other things.
    const key = plainName(item) === item.label ? item.asset : `${item.asset.replace(/-[^-]+$/, "")} ${plainName(item)} ${item.width} ${item.depth} ${item.group}`;
    found.set(key, [...found.get(key) ?? [], item]);
  }
  return [...found.values()].map((items) => ({ items }));
}
const FAMILIES = familiesOf(OFFERED), FAMILY_OF = new Map(FAMILIES.flatMap((family) => family.items.map((item) => [item.asset as string, family] as const)));
export const offeredThings = OFFERED;
/** The line of the list in which this thing stands, whatever colour it has now. */
export const lineIn = (things: readonly Thing[], asset: string): string => things.find(({ id }) => FAMILY_OF.has(id) && FAMILY_OF.get(id) === FAMILY_OF.get(asset))?.id ?? asset;
export function nextColour(asset: string): Item["asset"] | null {
  const items = FAMILY_OF.get(asset)?.items ?? [];
  return items.length > 1 ? items[(items.findIndex((item) => item.asset === asset) + 1) % items.length].asset : null;
}

export interface Shelf { readonly kind: string; readonly find: string; readonly language: Language; speak(said: Said): string }
/** What can be chosen: one kind, or everything that has the words that were typed. */
export function thingsOf({ kind, find, language, speak }: Shelf): readonly Thing[] {
  const typed = find.trim().toLowerCase(), groups: readonly string[] = KINDS.find((one) => one.id === kind)?.groups ?? [], has = (text: string) => text.toLowerCase().includes(typed);
  const sets = typed || kind === "sets" ? PROP_SETS.filter((set) => has(`${set.label} ${setName(set.label, "th")}`)).map((set): Thing => ({ id: `${SET}${set.id}`, name: setName(set.label, language), size: speak(["editor.setSize", { number: set.items.length }]), picture: null })) : [];
  if (kind === "sets" && !typed) return sets;
  const coloursOf = (asset: string) => { const count = FAMILY_OF.get(asset)?.items.length ?? 1; return count > 1 ? { colours: speak(["furnish.colours", { count }]) } : {}; };
  const found = typed ? familiesOf(OFFERED.filter((item) => searchWords(item).includes(typed))) : FAMILIES.filter(({ items }) => groups.length === 0 || groups.includes(items[0].group ?? ""));
  return [...sets, ...found.map(({ items }): Thing => ({ id: items[0].asset, name: thingName(items[0], language, items.length === 1), size: speak(["editor.thingSize", { width: items[0].width, depth: items[0].depth }]), picture: null, ...coloursOf(items[0].asset) }))];
}

const nameOfAsset = (asset: string, language: Language): string => { const item = ROOM_PROP_CATALOG.find((one) => one.asset === asset); return item ? thingName(item, language) : asset; };

export interface FurnishSource {
  readonly room: string; readonly language: Language; readonly kind: string; readonly find: string; readonly things: readonly Thing[]; readonly inHand: InHand; readonly picked: Pick<RoomLayoutProp, "id" | "asset"> | null;
  readonly editor: { readonly canUndo: boolean; readonly canRedo: boolean; readonly dirty: boolean; readonly saving: boolean; readonly problem: { readonly text: string } | null; readonly note: string | null };
  /** Why the last thing does not stand where it should. */ readonly refused: string | null;
  readonly words: { readonly notSaved: string; readonly nothingNew: string }; speak(said: Said): string;
}
export function furnishOf({ room, language, kind, find, things, inHand, picked, editor, refused, words, speak }: FurnishSource): Furnish {
  const hand = inHand.set === null && inHand.asset ? ROOM_PROP_CATALOG.find((item) => item.asset === inHand.asset) ?? null : null;
  return {
    room, kinds: KINDS.map(({ id, word }) => ({ id, name: speak([word]) })), kind, find, things, placing: inHand.set ? `${SET}${inHand.set.id}` : inHand.asset && lineIn(things, inHand.asset), turnsInHand: inHand.set !== null,
    hand: hand && { name: thingName(hand, language), size: speak(["editor.thingSize", { width: hand.width, depth: hand.depth }]), moreColours: nextColour(hand.asset) !== null },
    picked: picked && { id: picked.id, name: nameOfAsset(picked.asset, language) },
    canUndo: editor.canUndo && !editor.saving, canRedo: editor.canRedo && !editor.saving, changed: editor.dirty, saving: editor.saving,
    problem: editor.problem?.text ?? refused, note: inHand.hint ?? editor.note ?? (editor.dirty ? words.notSaved : words.nothingNew),
  };
}
