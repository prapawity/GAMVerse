import { PROP_SETS, ROOM_PROP_CATALOG, type RoomLayoutProp } from "@gammyverse/shared";
import { hasGeneratedArt } from "../../assets/generatedArt";
import type { Furnish, Thing } from "../frame";
import type { Said } from "../frame/said";
import type { InHand } from "../editing/placeSet";
import { classifyModifyProp } from "../modifyPropsCategories";
import type { WordKey } from "../words/words";

/** The kinds in the order in which they stand; a kind that the catalog names otherwise belongs to "all". */
export const KINDS = [
  { id: "sets", word: "editor.kind.sets", of: null }, { id: "furniture", word: "editor.kind.furniture", of: "Furniture & Workspaces" }, { id: "seating", word: "editor.kind.seating", of: "Seating" },
  { id: "nature", word: "editor.kind.nature", of: "Nature & Landscaping" }, { id: "decor", word: "editor.kind.decor", of: "Decor & Equipment" }, { id: "lights", word: "editor.kind.lights", of: "Lights & Signs" },
  { id: "food", word: "editor.kind.food", of: "Food & Kitchen" }, { id: "walls", word: "editor.kind.walls", of: "Walls & Openings" }, { id: "floors", word: "editor.kind.floors", of: "Floors & Paths" },
  { id: "street", word: "editor.kind.street", of: "Street & Vehicles" }, { id: "all", word: "editor.kind.all", of: null },
] as const satisfies readonly { id: string; word: WordKey; of: string | null }[];
export const FIRST_KIND = "furniture";
const SET = "set:";
export const setOfThing = (id: string): string | null => id.startsWith(SET) ? id.slice(SET.length) : null;
/** The thing that shows what a set is: its first one. */
export const pictureAsset = (id: string): string => { const set = setOfThing(id); return set === null ? id : PROP_SETS.find((one) => one.id === set)?.items[0]?.asset ?? id; };

const OFFERED = ROOM_PROP_CATALOG.filter((item) => item.editorRole !== "map-component" && item.editorRole !== "building-prefab" && item.editorRole !== "building-component" && hasGeneratedArt(item));

export interface Shelf { readonly kind: string; readonly find: string; speak(said: Said): string }
/** What can be chosen: one kind, or everything that has the words that were typed. */
export function thingsOf({ kind, find, speak }: Shelf): readonly Thing[] {
  const typed = find.trim().toLowerCase(), of = KINDS.find((one) => one.id === kind)?.of ?? null, has = (text: string) => text.toLowerCase().includes(typed);
  const sets = typed || kind === "sets" ? PROP_SETS.filter((set) => has(set.label)).map((set): Thing => ({ id: `${SET}${set.id}`, name: set.label, size: speak(["editor.setSize", { number: set.items.length }]), picture: null })) : [];
  if (kind === "sets" && !typed) return sets;
  const items = OFFERED.filter((item) => typed ? has(`${item.label} ${item.asset}`) : of === null || classifyModifyProp(item) === of);
  return [...sets, ...items.map((item): Thing => ({ id: item.asset, name: item.label, size: speak(["editor.thingSize", { width: item.width, depth: item.depth }]), picture: null }))];
}

export interface FurnishSource {
  readonly room: string; readonly kind: string; readonly find: string; readonly things: readonly Thing[]; readonly inHand: InHand; readonly picked: Pick<RoomLayoutProp, "id" | "asset"> | null;
  readonly editor: { readonly canUndo: boolean; readonly canRedo: boolean; readonly dirty: boolean; readonly saving: boolean; readonly problem: { readonly text: string } | null; readonly note: string | null };
  /** Why the last thing does not stand where it should. */ readonly refused: string | null;
  readonly words: { readonly notSaved: string; readonly nothingNew: string }; speak(said: Said): string;
}
export function furnishOf({ room, kind, find, things, inHand, picked, editor, refused, words, speak }: FurnishSource): Furnish {
  return {
    room, kinds: KINDS.map(({ id, word }) => ({ id, name: speak([word]) })), kind, find, things, placing: inHand.set ? `${SET}${inHand.set.id}` : inHand.asset, turnsInHand: inHand.set !== null,
    picked: picked && { id: picked.id, name: ROOM_PROP_CATALOG.find((item) => item.asset === picked.asset)?.label ?? picked.asset },
    canUndo: editor.canUndo && !editor.saving, canRedo: editor.canRedo && !editor.saving, changed: editor.dirty, saving: editor.saving,
    problem: editor.problem?.text ?? refused, note: inHand.hint ?? editor.note ?? (editor.dirty ? words.notSaved : words.nothingNew),
  };
}
