import { useMemo, useState } from "react";
import { ROOM_PROP_CATALOG, isTemplatePropAsset, type RoomLayoutProp } from "@gammyverse/shared";
import { hasGeneratedArt } from "../../assets/generatedArt";
import { Button, Choice, SearchField, StateNote } from "../kit";
import { PropThumbnail } from "../PropThumbnail";
import { useShownSettings } from "../../settings/browserSettings";
import { searchWords, thingName } from "../office/thingNames";
import { propName } from "./mapMerge";
import { useWords } from "../words/useWords";

// Only things drawn from GAMVerse's own art are offered; placed third-party things still show under "Already there".
const OFFERED = ROOM_PROP_CATALOG.filter(item => isTemplatePropAsset(item.asset) && hasGeneratedArt(item)), LOOSE = OFFERED.filter((item) => item.editorRole === "map-component");
const isCar = (item: (typeof OFFERED)[number]) => Boolean(item.vehicleId) || item.group === "Transporter";
const SHELVES = { parts: LOOSE.filter((item) => !isCar(item)), cars: LOOSE.filter(isCar), houses: OFFERED.filter((item) => item.editorRole === "building-prefab") };
const KINDS = (["parts", "cars", "houses", "placed"] as const).filter((kind) => kind === "placed" || SHELVES[kind].length > 0);

interface OutsideThingsProps { props: readonly RoomLayoutProp[]; inHand: string | null; pickedId: string | null; onTake(asset: RoomLayoutProp["asset"] | null): void; onPick(id: string | null): void; onDelete(id: string): void; onClose(): void }

/** Roads, trees, cars and houses: what stands outside of the rooms. */
export function OutsideThings({ props, inHand, pickedId, onTake, onPick, onDelete, onClose }: OutsideThingsProps) {
  const say = useWords(), { language } = useShownSettings(), [kind, setKind] = useState<(typeof KINDS)[number]>("parts"), [find, setFind] = useState("");
  const shown = useMemo(() => { const typed = find.trim().toLowerCase(); return kind === "placed" ? [] : SHELVES[kind].filter((item) => searchWords(item).includes(typed)); }, [kind, find]);
  return <section className="k-card editor-side" aria-labelledby="outside-title">
    <header><h2 id="outside-title">{say("editor.parts")}</h2><Button icon="close" word={say("close")} onPress={onClose} /></header>
    <div className="editor-side-body">
      <Choice look="tabs" name={say("outside.kind")} value={kind} answers={KINDS.map((value) => ({ value, word: say(`outside.${value}`) }))} onChoose={(next) => { setKind(next); setFind(""); onTake(null); onPick(null); }} />
      <p>{say(kind === "placed" ? "outside.move" : "outside.howTo")}</p>
      {kind === "placed" ? props.length === 0 ? <StateNote state="empty" title={say("outside.nonePlaced")} /> : <ul className="editor-placed">{props.map((prop) => <li key={prop.id} className={prop.id === pickedId ? "is-picked" : undefined}>
        <Button wide="start" word={propName(prop)} onPress={() => { onTake(null); onPick(prop.id); }} /><Button icon="trash" kind="danger" word={say("furnish.delete")} onPress={() => onDelete(prop.id)} /></li>)}</ul>
        : <><SearchField label={say("outside.find")} value={find} onChange={setFind} />
          {shown.length === 0 && <StateNote state="empty" title={say("outside.none")} />}
          <div className="editor-things">{shown.map((item) => <button type="button" key={item.asset} className={`k-row${inHand === item.asset ? " is-chosen" : ""}`} aria-pressed={inHand === item.asset} onClick={() => { onPick(null); onTake(inHand === item.asset ? null : item.asset); }}><span><PropThumbnail item={item} preview={item.preview} /></span><strong>{thingName(item, language)}</strong></button>)}</div></>}
    </div>
  </section>;
}
