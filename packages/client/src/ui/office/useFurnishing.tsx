import { useEffect, useMemo, useState } from "react";
import { ROOM_PROP_CATALOG, type RoomLayoutProp } from "@gammyverse/shared";
import type { FrameState, FrameViews, FrameWishes } from "../frame";
import { speak } from "../frame/said";
import { EMPTY_HAND, readySetInHand, thingInHand, type InHand } from "../editing/placeSet";
import type { Editor } from "../editing/useEditor";
import { PropThumbnail } from "../PropThumbnail";
import { PropInteractionEditor } from "../social/PropInteractionPanel";
import { useShownSettings } from "../../settings/browserSettings";
import { serverText } from "../words/serverText";
import { useWords } from "../words/useWords";
import { sayer } from "../words/words";
import { FIRST_KIND, furnishOf, lineIn, nextColour, pictureAsset, setOfThing, thingsOf } from "./furnishing";

/** The furniture editor as the office hands it in; null while nobody furnishes. Where things may stand is decided on the map. */
export interface FurnishingNow {
  readonly editor: Editor<RoomLayoutProp[]>; readonly inHand: InHand; readonly pickedId: string | null; readonly refused: string | null;
  take(next: InHand): void; pick(id: string | null): void; turn(id: string): void; oneMore(id: string): void; remove(id: string): void;
  /** Asks first when something is not saved. */ leave(then?: () => void): void;
}
interface Furnishing { readonly state: FrameState["furnish"]; readonly views: Pick<FrameViews, "thing" | "thingNote">; readonly wishes: Partial<FrameWishes> }

export function useFurnishing(now: FurnishingNow | null, room: string, open: FrameWishes["open"]): Furnishing {
  const say = useWords(), { language } = useShownSettings(), [kind, setKind] = useState<string>(FIRST_KIND), [find, setFind] = useState(""), on = now !== null, holds = now !== null && (now.inHand.asset ?? now.inHand.set) !== null;
  // Keep catalog metadata stable while movement and voice update the rest of the office.
  const things = useMemo(() => {
    const words = sayer(language);
    return on ? thingsOf({ kind, find, language, speak: (said) => speak(words, said) }) : [];
  }, [on, kind, find, language]);
  // Esc puts away what is in the hand; only with empty hands it closes the list.
  const take = now?.take;
  useEffect(() => {
    if (!holds || !take) return;
    const putAway = (event: KeyboardEvent) => { if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); take(EMPTY_HAND); } };
    window.addEventListener("keydown", putAway, true);
    return () => window.removeEventListener("keydown", putAway, true);
  }, [holds, take]);
  const picked = now?.editor.value?.find((prop) => prop.id === now.pickedId) ?? null;
  return {
    state: now && furnishOf({ room, language, kind, find, things, inHand: now.inHand, picked, editor: now.editor, refused: now.refused && serverText(now.refused), words: { notSaved: say("editor.notSaved"), nothingNew: say("editor.nothingNew") }, speak: (said) => speak(say, said) }),
    views: { thing: (id) => <ThingPicture asset={pictureAsset(id)} />, thingNote: (id) => <ThingNote now={now} id={id} /> },
    wishes: now ? {
      open: (panel) => { if (panel === "furnish" || panel === null) return; now.leave(() => open(panel)); }, chooseKind: setKind, findThing: setFind,
      placeThing: (id) => { const set = setOfThing(id), same = set === null ? now.inHand.set === null && now.inHand.asset !== null && lineIn(things, now.inHand.asset) === id : now.inHand.set?.id === set; now.pick(null); now.take(same ? EMPTY_HAND : set === null ? thingInHand(id as RoomLayoutProp["asset"]) : readySetInHand(set, now.inHand.set?.quarter ?? 0)); },
      furnish: (act) => {
        const { set } = now.inHand;
        if (act === "stop") now.leave();
        else if (act === "save") void now.editor.save(now.editor.problem !== null);
        else if (act === "colour") { const next = now.inHand.asset && nextColour(now.inHand.asset); if (next) now.take(thingInHand(next)); }
        else if (act === "undo" || act === "redo") now.editor[act]();
        else if (act === "turn" && set) now.take(readySetInHand(set.id, (set.quarter + 1) % 4));
        else if (picked) now[act === "turn" ? "turn" : act === "oneMore" ? "oneMore" : "remove"](picked.id);
      },
    } : {},
  };
}

function ThingPicture({ asset }: { asset: string }) {
  const item = ROOM_PROP_CATALOG.find((one) => one.asset === asset);
  return item ? <PropThumbnail item={item} preview={item.preview} /> : null;
}
function ThingNote({ now, id }: { now: FurnishingNow | null; id: string }) {
  const prop = now?.editor.value?.find((one) => one.id === id);
  return now && prop ? <PropInteractionEditor key={id} prop={prop} onChange={(interaction) => now.editor.change((current) => current.map((item) => item.id === id ? { ...item, interaction } : item), `interaction ${id}`)} /> : null;
}
