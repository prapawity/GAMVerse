import { useState } from "react";
import { useWords } from "../words/useWords";
import { Button, Icon, Pages, Panel, Question, SearchField, StateNote } from "../kit";
import { useFrame, useMainPlace, useRoom, useWishes } from "./frameContext";
import type { Furnish } from "./frameState";

/** Kinds that stand side by side; the rest is reached with "More". */
const KINDS_SHOWN = 4;

/** Choosing a thing. Placing it happens on the map, so this panel never covers all of it. */
export function FurnishPanel({ furnish }: { furnish: Furnish }) {
  const say = useWords(), wishes = useWishes(), main = useMainPlace(), { phone, tight, low } = useRoom(), [leaving, setLeaving] = useState(false), [first, setFirst] = useState(0);
  const { kinds } = furnish, shown = kinds.slice(first, first + (kinds.length > KINDS_SHOWN ? KINDS_SHOWN - 1 : KINDS_SHOWN)), stop = () => { if (furnish.changed && !leaving) setLeaving(true); else wishes.furnish("stop"); };
  const inHead = low && !phone, save = <Button wide={!low || phone} kind={main === "panel" ? "main" : "quiet"} icon="tick" word={say(inHead ? "furnish.saveShort" : "furnish.save")} busy={furnish.saving} onPress={() => wishes.furnish("save")} />;
  return <Panel width="narrow" staysOpen beside={inHead && !leaving ? save : undefined} title={say("furnish.title")} sub={low || phone ? undefined : furnish.room} onClose={stop} foot={leaving || inHead ? undefined : save}>
    {leaving ? <Question question={say("furnish.leaveQuestion")} text={say("furnish.notSaved")} stay={say("furnish.keepGoing")} go={say("furnish.doNotKeep")} danger onStay={() => setLeaving(false)} onGo={() => wishes.furnish("stop")} /> : <>
      <SearchField label={say("furnish.find")} hint={say(tight ? "furnish.find" : "furnish.findHint")} value={furnish.find} onChange={wishes.findThing} />
      {!furnish.find && <div className="f-kinds" role="group" aria-label={say("furnish.kinds")}>{shown.map((kind) => <button key={kind.id} type="button" className={`k-btn is-quiet k-answer${kind.id === furnish.kind ? " is-chosen" : ""}`} aria-pressed={kind.id === furnish.kind} onClick={() => wishes.chooseKind(kind.id)}>{kind.name}</button>)}
        {kinds.length > KINDS_SHOWN && <Button word={say("furnish.moreKinds")} onPress={() => setFirst(first + KINDS_SHOWN - 1 < kinds.length ? first + KINDS_SHOWN - 1 : 0)} />}</div>}
      {furnish.problem && <p className="k-problem" role="alert"><Icon name="warn" />{furnish.problem}</p>}
      {furnish.things.length === 0 ? <StateNote state="empty" title={say("furnish.nothing")} text={say("furnish.nothingHelp")} />
        : <Pages look="tiles" columns={2}>{furnish.things.map((thing) => <button key={thing.id} type="button" className={`k-row f-thing${thing.id === furnish.placing ? " is-chosen" : ""}`} aria-pressed={thing.id === furnish.placing} onClick={() => wishes.placeThing(thing.id)}><span className="f-thing-picture"><img src={thing.picture} alt="" draggable={false} /></span><strong>{thing.name}</strong><span>{thing.size}</span></button>)}</Pages>}
    </>}
  </Panel>;
}

/** On a phone the map and the list do not fit beside each other: first one chooses, then the list makes room for the map. */
export function FurnishLow({ furnish, onChooseMore }: { furnish: Furnish; onChooseMore(): void }) {
  const say = useWords(), wishes = useWishes(), main = useMainPlace();
  return <section className="k-card f-furnish-low" data-covers-map aria-label={say("furnish.title")}>
    {furnish.picked && <div role="group" aria-label={furnish.picked.name}><Button icon="turn" word={say("furnish.turn")} onPress={() => wishes.furnish("turn")} /><Button icon="copy" word={say("furnish.oneMore")} onPress={() => wishes.furnish("oneMore")} /><Button icon="trash" word={say("furnish.delete")} onPress={() => wishes.furnish("delete")} /></div>}
    <div><Button icon="undo" word={say("undo")} stopped={!furnish.canUndo} onPress={() => wishes.furnish("undo")} /><Button icon="redo" word={say("redo")} stopped={!furnish.canRedo} onPress={() => wishes.furnish("redo")} /></div>
    <div><Button icon="furnish" word={say("furnish.choose")} onPress={onChooseMore} /><Button kind={main === "panel" ? "main" : "quiet"} icon="tick" word={say("furnish.save")} busy={furnish.saving} onPress={() => wishes.furnish("save")} /></div>
  </section>;
}

/** What can be done with the thing that is picked on the map. */
export function FurnishTools({ furnish }: { furnish: Furnish }) {
  const say = useWords(), wishes = useWishes(), { wide } = useRoom();
  return <div className="f-furnish-tools" data-covers-map>
    <div className="k-card"><Button icon="undo" word={say("undo")} stopped={!furnish.canUndo} onPress={() => wishes.furnish("undo")} /><Button icon="redo" word={say("redo")} stopped={!furnish.canRedo} onPress={() => wishes.furnish("redo")} /></div>
    {furnish.picked && <div className="k-card" role="group" aria-label={furnish.picked.name}>{wide && <strong>{furnish.picked.name}</strong>}<Button icon="turn" word={say("furnish.turn")} onPress={() => wishes.furnish("turn")} /><Button icon="copy" word={say("furnish.oneMore")} onPress={() => wishes.furnish("oneMore")} /><Button icon="trash" word={say("furnish.delete")} onPress={() => wishes.furnish("delete")} /></div>}
  </div>;
}
