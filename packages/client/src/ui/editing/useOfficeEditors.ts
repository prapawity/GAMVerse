import { useEffect, useMemo, useRef } from "react";
import type { RoomLayout, RoomLayoutProp } from "@gammyverse/shared";
import type { MapLook } from "../../world/controls/mapControls";
import { diffProps } from "../../world/props/incrementalProps";
import { EDITOR_WORDS, listNames } from "./editorWords";
import { furnitureRules, mapRules } from "./editorRules";
import type { WorkStore } from "./editorSession";
import { LeaveGuard } from "./leaveGuard";
import { mapFault } from "./mapCheck";
import { changeNames, propName } from "./mapMerge";
import { keepAside, saveFurniture, saveMap } from "./saveWork";
import { storedWork } from "./storedWork";
import { useEditor, type Editor } from "./useEditor";

/** Furniture has no version for the whole room: each change carries the copy it started from (saveWork.ts). */
const NO_VERSION = 1;

type Versions = { version: number; desksVersion: number | null; furnitureVersion: number | null };
type Options = {
  endpoint: string; officeId: string | null; username: string | null;
  /** The server has my changes now. `base` is what they started from: the page may know something newer than both. */
  onMapSaved(saved: RoomLayout, base: RoomLayout, versions: Versions): void;
  onFurnitureSaved(saved: RoomLayoutProp[], base: RoomLayoutProp[], version: number | null): void;
  onMapClosed(): void;
  onFurnitureClosed(): void;
  onSwitchedOff(feature: "mapEditing" | "propEditing"): void;
};

export function furnitureNames(base: readonly RoomLayoutProp[], draft: readonly RoomLayoutProp[]) {
  const { added, changed, removed } = diffProps(base, draft), before = new Map(base.map((prop) => [prop.id, prop]));
  return [...added, ...changed, ...removed.map((id) => before.get(id)!)].map(propName);
}

const savedNote = (saved: string, newestKept: string[], keptFrom: string[]) => ({ note: newestKept.length ? EDITOR_WORDS.keptTheirs(listNames(newestKept), listNames(keptFrom)) : saved, stay: newestKept.length > 0 });
/** The map editor and the furniture editor of one office, and the one question before leaving either with unsaved work. */
export function useOfficeEditors(options: Options) {
  const { officeId, username } = options, live = useRef(options); live.current = options;
  const office = () => ({ url: `${live.current.endpoint}/offices/${live.current.officeId}` });
  const map = useEditor<RoomLayout>("map", {
    ...mapRules,
    send: async (base, draft, version, unanswered) => {
      const fault = mapFault(base, draft);
      if (fault) return { kind: "problem", problem: { text: EDITOR_WORDS.refused(fault), retry: false }, base, version };
      const outcome = await saveMap(office(), base, draft, version, unanswered);
      if (outcome.kind === "problem" && outcome.problem.switchedOff) live.current.onSwitchedOff("mapEditing");
      if (outcome.kind !== "saved") return outcome;
      live.current.onMapSaved(outcome.layout, base, outcome);
      return { kind: "saved", value: outcome.layout, version: outcome.version, ...savedNote(EDITOR_WORDS.mapSaved, outcome.newestKept, outcome.keptFrom) };
    },
    keepAside: (base, mine) => keepAside(office(), base, mine),
    store: () => (officeId && username ? storedWork("map", officeId, username) as WorkStore<RoomLayout> : null),
    onClosed: () => live.current.onMapClosed(),
  }, changeNames);
  const furniture = useEditor<RoomLayoutProp[]>("props", {
    ...furnitureRules,
    send: async (base, draft, version, unanswered) => {
      const outcome = await saveFurniture(office(), base, draft, unanswered);
      if ("retry" in outcome) {
        if (outcome.switchedOff) live.current.onSwitchedOff("propEditing");
        return { kind: "problem", problem: outcome, base, version };
      }
      live.current.onFurnitureSaved(outcome.props, base, outcome.version);
      return { kind: "saved", value: outcome.props, version, ...savedNote(EDITOR_WORDS.roomSaved, outcome.newestKept, outcome.keptFrom) };
    },
    store: () => (officeId && username ? storedWork("props", officeId, username) as WorkStore<RoomLayoutProp[]> : null),
    onClosed: () => live.current.onFurnitureClosed(),
  }, furnitureNames);
  const { open, receive } = furniture;

  const work = useRef(() => map.work() ?? furniture.work()); work.current = () => map.work() ?? furniture.work();
  const guard = useMemo(() => new LeaveGuard(() => work.current()), []);

  return { map, guard,
    furniture: { ...furniture, open: (newest: RoomLayoutProp[]) => open(newest, NO_VERSION), receive: (newest: RoomLayoutProp[]) => receive(newest, NO_VERSION) },
    /** The person did not choose to stop (rights, feature or account gone): the copies in the browser stay. */
    closeKeeping: () => { map.close(true); furniture.close(true); } };
}

/** Release an unused lock if the renderer fails after the preflight. With changes, keep Save and Stop editing available. */
export function useMapEditorView(editor: Editor<RoomLayout>, look: MapLook) {
  useEffect(() => {
    if (!editor.isOpen) return;
    if (!look.has3d) {
      if (!editor.isDirty() && !editor.saving && !editor.settling) editor.close(true);
    } else if (look.view === "2d") editor.setNote(EDITOR_WORDS.switchedTo3d);
  }, [editor.isOpen, look.has3d, editor.saving, editor.settling]);
}
