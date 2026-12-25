import { useMemo, useRef, useState } from "react";
import type { RoomLayout, RoomLayoutProp } from "@gammyverse/shared";
import { EDITOR_WORDS, listNames } from "./editorWords";
import { LeaveGuard } from "./leaveGuard";
import { mapFault } from "./mapCheck";
import { changeNames, propName } from "./mapMerge";
import { keepAside, saveFurniture, saveMap } from "./saveWork";
import { useEditor } from "./useEditor";
import { diffProps } from "../../world/props/incrementalProps";

type Versions = { version: number; desksVersion: number | null; furnitureVersion: number | null };
type Options = {
  endpoint: string; officeId: string | null; username: string | null;
  /** The server has this map now; show it without waiting for the message of the room. */
  onMapSaved(layout: RoomLayout, versions: Versions): void;
  onFurnitureSaved(props: RoomLayoutProp[], version: number | null): void;
  onMapClosed(): void;
  onFurnitureClosed(): void;
  onSwitchedOff(feature: "mapEditing" | "propEditing"): void;
};

export function furnitureNames(base: readonly RoomLayoutProp[], draft: readonly RoomLayoutProp[]) {
  const { added, changed, removed } = diffProps(base, draft), before = new Map(base.map((prop) => [prop.id, prop]));
  return [...added, ...changed, ...removed.map((id) => before.get(id)!)].map(propName);
}

/** The map editor and the furniture editor of one office, and the one question before leaving either with unsaved work. */
export function useOfficeEditors(options: Options) {
  const { officeId, username } = options, live = useRef(options); live.current = options;
  const office = () => ({ url: `${live.current.endpoint}/offices/${live.current.officeId}` });
  const map = useEditor("map", officeId, username, {
    names: changeNames,
    send: async (base, draft, version) => {
      const fault = mapFault(base, draft);
      if (fault) return { kind: "problem", problem: { text: EDITOR_WORDS.refused(fault), retry: false }, base, version };
      const outcome = await saveMap(office(), base, draft, version);
      if (outcome.kind === "problem" && outcome.problem.switchedOff) live.current.onSwitchedOff("mapEditing");
      if (outcome.kind !== "saved") return outcome;
      live.current.onMapSaved(outcome.layout, outcome);
      const { newestKept, keptFrom } = outcome;
      return { kind: "saved", value: outcome.layout, version: outcome.version, note: newestKept.length ? EDITOR_WORDS.keptTheirs(listNames(newestKept), listNames(keptFrom)) : EDITOR_WORDS.mapSaved, stay: newestKept.length > 0 };
    },
    onClosed: () => live.current.onMapClosed(),
  });
  const furniture = useEditor("props", officeId, username, {
    names: furnitureNames,
    send: async (base, draft, version) => {
      const outcome = await saveFurniture(office(), base, draft);
      if ("retry" in outcome) {
        if (outcome.switchedOff) live.current.onSwitchedOff("propEditing");
        return { kind: "problem", problem: outcome, base, version };
      }
      live.current.onFurnitureSaved(outcome.props, outcome.version);
      const { newestKept, keptFrom } = outcome;
      return { kind: "saved", value: outcome.props, version: outcome.version ?? version, note: newestKept.length ? EDITOR_WORDS.keptTheirs(listNames(newestKept), listNames(keptFrom)) : EDITOR_WORDS.roomSaved, stay: newestKept.length > 0 };
    },
    onClosed: () => live.current.onFurnitureClosed(),
  });

  const work = useRef(() => map.work() ?? furniture.work()); work.current = () => map.work() ?? furniture.work();
  const guard = useMemo(() => new LeaveGuard(() => work.current()), []);

  const [settling, setSettling] = useState(false);
  /** After a conflict. Mine is put aside first whenever a part of it is not in what comes next; only then the editor moves on. */
  const settleConflict = async (joined: { layout: RoomLayout; newestKept: string[] } | null) => {
    const base = map.base(), mine = map.draft(), { conflict } = map;
    if (!conflict || !base || !mine || settling) return;
    if (!joined || joined.newestKept.length > 0) {
      setSettling(true);
      const kept = await keepAside(office(), base, mine).finally(() => setSettling(false));
      if (!kept) { map.setNote(EDITOR_WORDS.keepFailed); return; }
    }
    map.restart(conflict.newest, joined?.layout ?? conflict.newest, conflict.version);
    map.setNote(!joined ? EDITOR_WORDS.keptAside : joined.newestKept.length ? EDITOR_WORDS.joinedWithout(listNames(joined.newestKept), conflict.person) : EDITOR_WORDS.joined);
  };

  return { map, furniture, guard, settling, settleConflict,
    /** The person did not choose to stop (rights, feature or account gone): the copies in the browser stay. */
    closeKeeping: () => { map.close(true); furniture.close(true); } };
}
