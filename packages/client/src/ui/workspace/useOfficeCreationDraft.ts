import { useEffect, useRef, useState } from "react";
import type { RoomLayout } from "@gammyverse/shared";
import { personSettings } from "../../settings/browserSettings";
import { sayNow } from "../words/sayNow";
import { areOfficeTeamNamesValid, normalizeOfficeTeamNames, resizeOfficeTeamNames } from "./teamNames";
import { officeCreationCounts, keptTeamCount, type NewOfficeMapKind } from "./newOfficeMap";
import { OfficeCreationDraft, tenTeamOfficeChoice, type OfficeDraftInputs } from "./officeCreationDraft";
import { useTemplateSportsFeatures } from "./useTemplateSportsFeatures";

const freshDraft = () => new OfficeCreationDraft(Math.floor(Math.random() * 0x1_0000_0000));
const initialChoice = tenTeamOfficeChoice();
/** The creation form owns its editable counts, names and seed together. */
export function useOfficeCreationDraft(open: boolean) {
  const sports = useTemplateSportsFeatures(open);
  const [people, setPeople] = useState(initialChoice.people), [chosen, setChosen] = useState<number | null>(initialChoice.teams);
  const [written, setWritten] = useState<string[]>([]), [kind, setKind] = useState<NewOfficeMapKind>(initialChoice.kind);
  const [draft, setDraft] = useState(freshDraft);
  const { teams, desks, valid, paired } = officeCreationCounts(people, chosen, kind), names = resizeOfficeTeamNames(written, teams);
  const namesValid = areOfficeTeamNamesValid(names, teams);
  const inputs: OfficeDraftInputs = { kind, people, teamNames: normalizeOfficeTeamNames(names, teams), language: personSettings.shown().language, disabledActivityAssets: sports.disabledActivityAssets };
  const latest = useRef(inputs); latest.current = inputs;
  const [preview, setPreview] = useState<{ layout: RoomLayout | null; loading: boolean; failed: boolean }>({ layout: null, loading: false, failed: false });
  useEffect(() => {
    if (!open || !paired) { setPreview({ layout: null, loading: false, failed: false }); return; }
    setPreview({ layout: null, loading: true, failed: false });
    if (!sports.ready) return;
    const timer = setTimeout(() => {
      try { setPreview({ layout: draft.preview(latest.current), loading: false, failed: false }); }
      catch { setPreview({ layout: null, loading: false, failed: true }); }
    }, 0);
    return () => clearTimeout(timer);
  }, [open, paired, draft, inputs.language, people, teams, sports.ready, sports.disabledActivityAssets]);
  return { people, teams, names, desks, valid, namesValid, kind, paired, preview, templateReady: sports.ready,
    setKind, setTeams: setChosen,
    setPeople: (next: number) => { setPeople(next); setChosen(count => keptTeamCount(next, count, kind)); },
    setName: (index: number, value: string) => setWritten(current => resizeOfficeTeamNames(current, Math.max(current.length, teams)).map((name, at) => at === index ? value : name)),
    chooseTenTeams: () => { setKind(initialChoice.kind); setPeople(initialChoice.people); setChosen(initialChoice.teams); },
    layout: () => {
      if (!sports.ready) throw new Error(sayNow("create.previewLoading"));
      return draft.submit(latest.current);
    }, afterCreated: () => setDraft(freshDraft()),
  };
}
