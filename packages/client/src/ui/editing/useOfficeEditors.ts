import { useEffect, useMemo, useRef } from "react";
import type { OfficeLayoutKind, RoomLayout, RoomLayoutProp } from "@gammyverse/shared";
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
import { EditorLayoutScope } from "./editorLayoutScope";
import { useEditor, type Editor } from "./useEditor";

/** Furniture has no version for the whole room: each change carries the copy it started from (saveWork.ts). */
const NO_VERSION = 1;

type Versions = { version: number; desksVersion: number | null; furnitureVersion: number | null };
type Options = {
  endpoint: string; officeId: string | null; username: string | null;
  /** The server has my changes now. `base` is what they started from: the page may know something newer than both. */
  onMapSaved(saved: RoomLayout, base: RoomLayout, versions: Versions): void;
  onFurnitureSaved(saved: RoomLayoutProp[], base: RoomLayoutProp[], version: number | null): void;
  onLayoutChanged(hadWork: boolean, refresh: boolean, preservePending: boolean): void;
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
  const switchEditors = useRef<(notify: boolean, refresh: boolean, preservePending: boolean) => void>(() => {});
  const scope = useMemo(() => new EditorLayoutScope(() => `${live.current.officeId ?? ""}/${live.current.username ?? ""}`, (notify, refresh, preservePending) => switchEditors.current(notify, refresh, preservePending)), []);
  const office = (layoutKind: OfficeLayoutKind) => ({ url: `${live.current.endpoint}/offices/${live.current.officeId}`, layoutKind });
  const layoutProblem = () => ({ text: EDITOR_WORDS.layoutChanged, retry: false, layoutChanged: true });
  const map = useEditor<RoomLayout>("map", {
    ...mapRules,
    send: async (base, draft, version, unanswered, layoutKind) => {
      const ticket = scope.capture();
      if (!map.opened() || ticket.layoutKind !== layoutKind) return { kind: "problem", problem: layoutProblem(), base, version };
      const fault = mapFault(base, draft);
      if (fault) return { kind: "problem", problem: { text: EDITOR_WORDS.refused(fault), retry: false }, base, version };
      const outcome = await saveMap(office(layoutKind), base, draft, version, unanswered);
      const current = scope.current(ticket);
      if (!current) scope.capture();
      if (!current && outcome.kind !== "saved") return { kind: "problem", problem: layoutProblem(), base, version };
      if (outcome.kind === "problem" && outcome.problem.layoutChanged) scope.invalidate();
      if (outcome.kind === "problem" && outcome.problem.switchedOff) live.current.onSwitchedOff("mapEditing");
      if (outcome.kind !== "saved") return outcome;
      if (current) live.current.onMapSaved(outcome.layout, base, outcome);
      return { kind: "saved", value: outcome.layout, version: outcome.version, ...savedNote(EDITOR_WORDS.mapSaved, outcome.newestKept, outcome.keptFrom) };
    },
    keepAside: async (base, mine, layoutKind) => { const ticket = scope.capture(); if (!map.opened() || ticket.layoutKind !== layoutKind) return false; const kept = await keepAside(office(layoutKind), base, mine); return scope.current(ticket) && kept; },
    store: (kind) => (officeId && username ? storedWork("map", officeId, username, undefined, kind) as WorkStore<RoomLayout> : null),
    onClosed: () => live.current.onMapClosed(),
  }, changeNames);
  const furniture = useEditor<RoomLayoutProp[]>("props", {
    ...furnitureRules,
    send: async (base, draft, version, unanswered, layoutKind) => {
      const ticket = scope.capture();
      if (!furniture.opened() || ticket.layoutKind !== layoutKind) return { kind: "problem", problem: layoutProblem(), base, version };
      const outcome = await saveFurniture(office(layoutKind), base, draft, unanswered);
      const current = scope.current(ticket);
      if (!current) scope.capture();
      if (!current && "retry" in outcome) return { kind: "problem", problem: layoutProblem(), base, version };
      if ("retry" in outcome) {
        if (outcome.layoutChanged) scope.invalidate();
        if (outcome.switchedOff) live.current.onSwitchedOff("propEditing");
        return { kind: "problem", problem: outcome, base, version };
      }
      if (current) live.current.onFurnitureSaved(outcome.props, base, outcome.version);
      return { kind: "saved", value: outcome.props, version, ...savedNote(EDITOR_WORDS.roomSaved, outcome.newestKept, outcome.keptFrom) };
    },
    store: (kind) => (officeId && username ? storedWork("props", officeId, username, undefined, kind) as WorkStore<RoomLayoutProp[]> : null),
    onClosed: () => live.current.onFurnitureClosed(),
  }, furnitureNames);
  switchEditors.current = (notify, refresh, preservePending) => {
    const hadWork = map.isDirty() || furniture.isDirty() || map.offer !== null || furniture.offer !== null;
    guard.cancel();
    map.suspend(notify ? "layout" : "office"); furniture.suspend(notify ? "layout" : "office");
    if (notify) live.current.onLayoutChanged(hadWork, refresh, preservePending);
  };
  useEffect(() => { scope.capture(); }, [officeId, username]);
  const receiveLayoutKind = (kind: OfficeLayoutKind, expectedOfficeId = live.current.officeId, fromHttp = false) => { if (expectedOfficeId === live.current.officeId) scope.receive(kind, !fromHttp); };
  const { open, receive } = furniture;

  const work = useRef(() => map.work() ?? furniture.work()); work.current = () => map.work() ?? furniture.work();
  const guard = useMemo(() => new LeaveGuard(() => work.current()), []);

  return { layoutKind: scope.readKind(), map: { ...map,
      open: (newest: RoomLayout, version: number, kind = scope.capture().layoutKind) => { scope.receive(kind); map.open(newest, version, kind); },
      receive: (newest: RoomLayout, version: number) => map.receive(newest, version, scope.capture().layoutKind) }, guard,
    captureRead: () => scope.capture(), currentRead: (ticket: ReturnType<EditorLayoutScope["capture"]>) => scope.current(ticket), acceptRead: (ticket: ReturnType<EditorLayoutScope["capture"]>, kind: OfficeLayoutKind) => scope.accept(ticket, kind), receiveLayoutKind, matchesLayout: (kind: OfficeLayoutKind) => scope.matches(kind),
    furniture: { ...furniture, open: (newest: RoomLayoutProp[], version = NO_VERSION, kind = scope.capture().layoutKind) => { scope.receive(kind); open(newest, version, kind); }, receive: (newest: RoomLayoutProp[]) => receive(newest, NO_VERSION, scope.capture().layoutKind) },
    /** The person did not choose to stop (rights, feature or account gone): the copies in the browser stay. */
    closeKeeping: () => { guard.cancel(); map.suspend("office"); furniture.suspend("office"); } };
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
