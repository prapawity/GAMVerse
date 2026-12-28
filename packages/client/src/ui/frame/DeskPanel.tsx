import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button, Icon, ListRow, Pages, Panel, SearchField, StateNote } from "../kit";
import { findDesks } from "../office/freeDesks";
import { useWords } from "../words/useWords";
import { useFrame, useMainPlace, useWishes } from "./frameContext";

/** A choice belongs only to this opening. A late answer must not start
 * travel or close a different panel after Escape. */
export function DeskPanel() {
  const say = useWords(), wishes = useWishes(), main = useMainPlace();
  const desks = useFrame(state => state.desks), me = useFrame(state => state.me);
  const [typed, search] = useState(""), [chosen, choose] = useState<string | null>(null);
  const [busy, setBusy] = useState(false), [problem, setProblem] = useState<"taken" | "failed" | null>(null);
  const mounted = useRef(false);
  useLayoutEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => { wishes.refreshDesks(); }, [wishes]);
  const readOnly = desks.canClaimDesk === false;
  const list = desks.state === "ready" ? findDesks(desks.items, typed) : [];
  const at = list.findIndex(desk => desk.id === chosen), selected = list[at];
  const claim = async () => {
    if (readOnly || !selected || busy) return;
    setBusy(true); setProblem(null);
    const result = await wishes.chooseDesk(selected.id);
    if (!mounted.current) return;
    setBusy(false);
    if (result === "mine") wishes.walkToClaimedDesk(selected.id);
    else { choose(null); setProblem(result); }
  };
  return <Panel title={say("desk.free")} onClose={() => wishes.open(null)}
    foot={!readOnly && !me.hasDesk && selected && <Button wide kind={main === "panel" ? "main" : "quiet"} icon="tick" word={say("desk.use")} sub={[selected.team, selected.name].filter(Boolean).join(" · ")} busy={busy} onPress={claim} />}>
    {readOnly && !me.hasDesk && <p role="status">{say("desk.membersOnly")}</p>}
    {!readOnly && problem && !me.hasDesk && <p role="alert" className="k-problem"><Icon name="warn" />{say(problem === "taken" ? "desk.taken" : "desk.failed")}</p>}
    {me.hasDesk ? <StateNote state="empty" title={say("desk.owned")} action={me.atDesk ? undefined : { word: say("me.goToMyDesk"), icon: "walk", onPress: () => wishes.goToMyDesk() }} />
      : desks.state !== "ready" ? <StateNote state={desks.state} onTryAgain={() => wishes.refreshDesks()} />
      : desks.items.length === 0 ? <StateNote state="empty" title={say("desk.noFree")} />
      : <>
        <SearchField label={say("desk.search")} value={typed} onChange={text => { search(text); choose(null); }} />
        {!list.length ? <StateNote state="empty" title={say("places.noneFound")} />
          : <Pages keep={selected ? { id: selected.id, at } : null}>{list.map(desk =>
            <ListRow key={desk.id} opens chosen={desk === selected} picture={<Icon name="desk" />} name={desk.name} sub={desk.team}
              after={<Icon name={selected === desk ? "tick" : "right"} />} onPress={() => { if (!busy) choose(selected === desk ? null : desk.id); }}>
              <Button wide icon="walk" word={say("desk.look")} stopped={busy} onPress={() => wishes.goToRoom(desk.zoneId)} />
            </ListRow>)}</Pages>}
      </>}
  </Panel>;
}
