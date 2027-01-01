import { useActivityFlags } from "../activities/useActivityFlags";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { activityFeature, ROOM_PROP_CATALOG, isTemplatePropAsset, roomPropDefinition, type RoomLayoutProp } from "@gammyverse/shared";
import { hasGeneratedArt } from "../../assets/generatedArt";
import { Button, Choice, SearchField, StateNote } from "../kit";
import { IconButton } from "../kit/IconButton";
import { PropThumbnail } from "../PropThumbnail";
import { useShownSettings } from "../../settings/browserSettings";
import { searchWords, thingName } from "../office/thingNames";
import { propName } from "./mapMerge";
import { useWords } from "../words/useWords";

// Only things drawn from GAMVerse's own art are offered; placed third-party things still show under "Already there".
const OFFERED = ROOM_PROP_CATALOG.filter(item => isTemplatePropAsset(item.asset) && (activityFeature(item.asset) || hasGeneratedArt(item))), LOOSE = OFFERED.filter((item) => item.editorRole === "map-component");
const isCar = (item: (typeof OFFERED)[number]) => Boolean(item.vehicleId) || item.group === "Transporter";
const SHELVES = { parts: LOOSE.filter((item) => !isCar(item) && !activityFeature(item.asset)), activities: LOOSE.filter(item => activityFeature(item.asset)), cars: LOOSE.filter(isCar), houses: OFFERED.filter((item) => item.editorRole === "building-prefab") };
const KINDS = (["parts", "activities", "cars", "houses", "placed"] as const).filter((kind) => kind === "placed" || SHELVES[kind].length > 0);

interface OutsideThingsProps { props: readonly RoomLayoutProp[]; inHand: string | null; pickedId: string | null; onTake(asset: RoomLayoutProp["asset"] | null): void; onPick(id: string | null): void; onDelete(id: string): void; onClose(): void }

/** Roads, trees, cars and houses: what stands outside of the rooms. */
export function OutsideThings({ props, inHand, pickedId, onTake, onPick, onDelete, onClose }: OutsideThingsProps) {
  const say = useWords(), { language } = useShownSettings(), [kind, setKind] = useState<(typeof KINDS)[number]>("parts"), [find, setFind] = useState("");
  const flags = useActivityFlags();
  const shown = useMemo(() => { const typed = find.trim().toLowerCase(); return kind === "placed" ? [] : SHELVES[kind].filter((item) => {
    const feature = activityFeature(item.asset);
    return (!feature || flags[feature]) && searchWords(item).includes(typed);
  }); }, [kind, find, flags]);
  const selected = inHand ? roomPropDefinition(inHand) : undefined;
  const picked = pickedId ? props.find(prop => prop.id === pickedId) : undefined;
  const placedName = (prop: RoomLayoutProp) => {
    const item = roomPropDefinition(prop.asset);
    return item ? thingName(item, language) : propName(prop);
  };
  const selection = selected ? thingName(selected, language) : picked ? placedName(picked) : null;
  const back = useRef<HTMLDivElement>(null), previousChoice = useRef<HTMLButtonElement | null>(null);
  // On narrow screens the results disappear during placement. Keep the keyboard
  // in the picker, then return it to the same result without resetting scroll.
  useLayoutEffect(() => {
    if (!previousChoice.current) return;
    if (selection && back.current?.getClientRects().length) {
      back.current.querySelector("button")?.focus({ preventScroll: true });
    } else {
      if (!selection) previousChoice.current.focus({ preventScroll: true });
      previousChoice.current = null;
    }
  }, [selection]);
  return <section className={`k-card editor-side editor-outside${selection ? " has-selection" : ""}`} aria-labelledby="outside-title">
    <header>
      {selection && <div className="editor-return" ref={back}><IconButton icon="back" word={say("outside.browse")} onPress={() => { onTake(null); onPick(null); }} /></div>}
      <h2 id="outside-title"><span>{say("editor.parts")}</span>{selection && <span className="editor-picked-name">{selection}</span>}</h2>
      <IconButton icon="close" word={say("close")} onPress={onClose} />
    </header>
    <div className="editor-outside-controls">
      <Choice look="tabs" name={say("outside.kind")} value={kind} answers={KINDS.map((value) => ({ value, word: say(`outside.${value}`) }))} onChoose={(next) => { setKind(next); setFind(""); onTake(null); onPick(null); }} />
      {kind !== "placed" && <SearchField label={say("outside.find")} value={find} onChange={setFind} />}
    </div>
    <div className="editor-side-body editor-outside-results" onClickCapture={event => {
      previousChoice.current = event.target instanceof Element ? event.target.closest<HTMLButtonElement>("button:not(.k-tool-button)") : null;
    }}>
      {kind === "placed" ? props.length === 0 ? <StateNote state="empty" title={say("outside.nonePlaced")} /> : <ul className="editor-placed">{props.map((prop) => <li key={prop.id} className={prop.id === pickedId ? "is-picked" : undefined}>
        <Button wide="start" word={placedName(prop)} onPress={() => { onTake(null); onPick(prop.id); }} /><IconButton icon="trash" kind="danger" word={`${say("furnish.delete")} · ${placedName(prop)}`} onPress={() => onDelete(prop.id)} /></li>)}</ul>
        : <>
          {shown.length === 0 && <StateNote state="empty" title={say(kind === "activities" && !find ? "outside.disabled" : "outside.none")} />}
          <div className="editor-things">{shown.map((item) => <button type="button" key={item.asset} title={thingName(item, language)} aria-label={thingName(item, language)} className={`k-row${inHand === item.asset ? " is-chosen" : ""}`} aria-pressed={inHand === item.asset} onClick={() => { onPick(null); onTake(inHand === item.asset ? null : item.asset); }}><span><PropThumbnail item={item} preview={item.preview} /></span><strong>{thingName(item, language)}{kind === "activities" && <small> · {item.width} × {item.depth} m</small>}</strong></button>)}</div></>}
    </div>
    <footer className="editor-outside-selection" aria-live="polite">
      {selection && <strong>{selection}</strong>}
      <p>{say(kind === "placed" ? "outside.move" : "outside.howTo")}</p>
    </footer>
  </section>;
}
