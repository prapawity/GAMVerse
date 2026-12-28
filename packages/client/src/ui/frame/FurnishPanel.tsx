import { CatalogPage } from "./CatalogPage";
import { useRef, useState } from "react";
import { useWords } from "../words/useWords";
import { Button, Icon, Pages, Panel, SearchField, StateNote, useOpened } from "../kit";
import { tileColumns } from "./tileColumns";
import { useMainPlace, useRoom, useViews, useWishes } from "./frameContext";
import type { Furnish } from "./frameState";

/** Kinds that stand side by side; the rest is reached with "More". */
const KINDS_SHOWN = 3;

/** Choosing a thing. Placing it happens on the map, so this panel never covers all of it. */
export function FurnishPanel({ furnish }: { furnish: Furnish }) {
  const say = useWords();
  const wishes = useWishes();
  const views = useViews();
  const main = useMainPlace();
  const { phone, tight, short } = useRoom(), dense = short && !phone, lowTiles = short && !tight;
  // The question about unsaved work is asked by the owner of the work, on every way out.
  const close = () => wishes.furnish("stop");
  const [allKinds, setAllKinds] = useState(false);
  const { kinds } = furnish;
  // The chosen kind always stands in the row, so one sees what the list shows.
  const first = kinds.slice(0, KINDS_SHOWN), chosen = kinds.find((kind) => kind.id === furnish.kind), shown = !chosen || first.includes(chosen) ? first : [...first.slice(0, -1), chosen];
  const kindButton = (kind: Furnish["kinds"][number]) => <button key={kind.id} type="button" className={`k-btn is-quiet k-answer${kind.id === furnish.kind ? " is-chosen" : ""}`} aria-pressed={kind.id === furnish.kind} onClick={() => { setAllKinds(false); wishes.chooseKind(kind.id); }}>{kind.name}</button>;
  const save = <Button wide={!dense} kind={main === "panel" ? "main" : "quiet"} icon="tick" word={say(dense ? "furnish.saveShort" : "furnish.save")} busy={furnish.saving} stopped={!furnish.changed && !furnish.saving} onPress={() => wishes.furnish("save")} />;
  return <Panel width="narrow" staysOpen beside={dense ? save : undefined} title={say("furnish.title")} sub={dense || phone ? undefined : furnish.room} onClose={close} foot={dense ? undefined : <>{furnish.note && <span className="f-furnish-note" role="status">{furnish.note}</span>}{save}</>}>
    <>
      <SearchField label={say("furnish.find")} hint={say(tight ? "furnish.find" : "furnish.findHint")} value={furnish.find} onChange={wishes.findThing} />
      {!furnish.find && <div className="f-kinds" role="group" aria-label={say("furnish.kinds")}>
        {shown.map(kindButton)}
        <Button word={say("furnish.moreKinds")} opens={allKinds} onPress={() => setAllKinds(!allKinds)} />
      </div>}
      {phone && furnish.problem && <p className="k-problem" role="alert"><Icon name="warn" />{furnish.problem}</p>}
      {allKinds && !furnish.find ? <Pages look="tiles" count="pages" columns={3}>{kinds.map(kindButton)}</Pages> : furnish.things.length === 0 ? <StateNote state="empty" title={say("furnish.nothing")} text={say("furnish.nothingHelp")} />
        : <CatalogPage items={furnish.things} resetKey={furnish.kind + "/" + furnish.find} columns={tileColumns(furnish.things.map(({ name }) => name), lowTiles)} render={(thing) => <button key={thing.id} type="button" className={`k-row f-thing${thing.id === furnish.placing ? " is-chosen" : ""}`} aria-pressed={thing.id === furnish.placing} onClick={() => wishes.placeThing(thing.id)}>
          <span className="f-thing-picture">{thing.picture ? <img src={thing.picture} alt="" draggable={false} /> : views.thing(thing.id)}</span><strong>{thing.name}</strong>{!lowTiles && <span>{thing.colours ?? thing.size}</span>}
        </button>} />}
    </>
  </Panel>;
}

/** On a phone the map and the list do not fit beside each other: first one chooses, then the list makes room for the map. */
export function FurnishLow({ furnish, onChooseMore }: { furnish: Furnish; onChooseMore(): void }) {
  const say = useWords();
  const wishes = useWishes();
  const main = useMainPlace();
  const { tight } = useRoom();
  const card = useRef<HTMLElement>(null);
  const close = () => wishes.furnish("stop");
  useOpened(card, close);
  return <section ref={card} className="k-card f-furnish-low" data-covers-map aria-label={say("furnish.title")}>
    <>
      {furnish.picked && <PickedTools id={furnish.picked.id} name={furnish.picked.name} />}
      <InHand furnish={furnish} />
      {furnish.problem && <p className="k-problem" role="alert"><Icon name="warn" />{furnish.problem}</p>}
      <div>
        <Button icon="undo" word={say("undo")} stopped={!furnish.canUndo} onPress={() => wishes.furnish("undo")} />
        <Button icon="redo" word={say("redo")} stopped={!furnish.canRedo} onPress={() => wishes.furnish("redo")} />
        <Button icon="close" word={say("close")} onPress={close} />
      </div>
      <div>
        <Button icon="furnish" word={say("furnish.choose")} onPress={onChooseMore} />
        <Button kind={main === "panel" ? "main" : "quiet"} icon="tick" word={say(tight ? "furnish.saveShort" : "furnish.save")} busy={furnish.saving} stopped={!furnish.changed && !furnish.saving} onPress={() => wishes.furnish("save")} />
      </div>
    </>
  </section>;
}

/** What can be done with the thing that is picked on the map. */
function PickedTools({ id, name, card, shown }: { id?: string; name: string; card?: boolean; shown?: boolean }) {
  const say = useWords(), wishes = useWishes(), views = useViews(), [noting, setNoting] = useState<string | null>(null), note = id !== undefined && noting === id ? views.thingNote(id) : null;
  return <>
    <div className={card ? "k-card" : undefined} role="group" aria-label={name}>
      {shown && <strong>{name}</strong>}
      <Button icon="turn" word={say("furnish.turn")} onPress={() => wishes.furnish("turn")} />
      <Button icon="copy" word={say("furnish.oneMore")} onPress={() => wishes.furnish("oneMore")} />
      <Button kind="danger" icon="trash" word={say("furnish.delete")} onPress={() => wishes.furnish("delete")} />
      {id !== undefined && <Button icon="link" word={say("editor.thingNote")} opens={note !== null} onPress={() => setNoting(note ? null : id)} />}
    </div>
    {note && <div className="k-card f-thing-note">{note}</div>}
  </>;
}

/** What the next press puts down, and what can still be changed about it. */
function InHand({ furnish: { hand, turnsInHand } }: { furnish: Furnish }) {
  const say = useWords(), wishes = useWishes();
  return <>
    {hand && <span className="f-in-hand"><strong>{hand.name}</strong><span>{hand.size}</span></span>}
    {hand?.moreColours && <Button icon="turn" word={say("furnish.nextColour")} onPress={() => wishes.furnish("colour")} />}
    {turnsInHand && <Button icon="turn" word={say("furnish.turn")} onPress={() => wishes.furnish("turn")} />}
  </>;
}

export function FurnishTools({ furnish }: { furnish: Furnish }) {
  const say = useWords();
  const wishes = useWishes();
  const { wide } = useRoom();
  return <div className="f-furnish-tools" data-covers-map>
    <div className="k-card">
      <Button icon="undo" word={say("undo")} stopped={!furnish.canUndo} onPress={() => wishes.furnish("undo")} />
      <Button icon="redo" word={say("redo")} stopped={!furnish.canRedo} onPress={() => wishes.furnish("redo")} />
    </div>
    {furnish.picked && <PickedTools card shown={wide} id={furnish.picked.id} name={furnish.picked.name} />}
    {(furnish.turnsInHand || furnish.hand) && <div className="k-card"><InHand furnish={furnish} /></div>}
    {furnish.problem && <p className="k-card k-problem f-furnish-problem" role="alert"><Icon name="warn" />{furnish.problem}</p>}
  </div>;
}
