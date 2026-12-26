import { useEffect, useRef, useState } from "react";
import { createOfficeEditingCommands, type EditingBindings, type EditingSnapshot } from "./officeEditingCommands";
import { duplicateSelected, listenForDuplicateProp } from "./duplicatePropShortcut";
import { createPlacementFeedback, type PlacementPerson } from "./placementFeedback";

type Options = Omit<EditingSnapshot, "selection"> & {
  selectedId: string | null; open: boolean;
  players(): Iterable<readonly [string, PlacementPerson]>; ownSession(): string | null;
};
/** Selection remains local; editor history and render snapshots retain their existing owners. */
export function useOfficeEditingCommands(options: Options, bindings: Omit<EditingBindings, "selectExtra" | "feedback">) {
  const [extraSelectedPropIds, selectExtra] = useState<readonly string[]>([]);
  const feedback = createPlacementFeedback(options.layout, options.players, options.ownSession, bindings.setError);
  const commands = createOfficeEditingCommands({ ...options, selection: { primary: options.selectedId, extra: extraSelectedPropIds } }, { ...bindings, selectExtra, feedback });
  const shortcut = useRef<() => boolean>(() => false);
  shortcut.current = () => duplicateSelected(options.open, options.selectedId, commands.duplicateOfficeProp);
  useEffect(() => listenForDuplicateProp(window, () => shortcut.current()), []);
  return { ...commands, extraSelectedPropIds };
}
