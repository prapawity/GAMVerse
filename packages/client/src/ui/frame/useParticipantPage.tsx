import { useLayoutEffect, useRef, useState } from "react";
import { IconButton } from "../kit/IconButton";
import { useWords } from "../words/useWords";
import { participantPage } from "./facePlaces";
import { useFrame } from "./frameContext";
import { keepSame } from "./frameStore";

/** Page by membership order. A speaking update must not change the page being viewed. */
export function useParticipantPage(capacity: number) {
  const say = useWords(), previous = useRef<readonly string[]>([]);
  const count = useFrame(state => state.talk?.people.length ?? 0);
  const session = useFrame(state => state.talk?.sinceMs);
  const [requested, select] = useState(0);
  const { start, end, index, pages } = participantPage(count, capacity, requested);
  useLayoutEffect(() => { select(index); }, [index]);
  useLayoutEffect(() => { select(0); }, [session]);
  const shown = useFrame(state => previous.current = keepSame(previous.current,
    state.talk?.people.slice(start, end).map(person => person.id) ?? []));
  const paged = pages > 1;
  const back = paged && <IconButton icon="left" word={say("pages.previous")} stopped={index === 0} onPress={() => select(index - 1)} />;
  const next = paged && <IconButton icon="right" word={say("pages.next")} stopped={index === pages - 1} onPress={() => select(index + 1)} />;
  const label = paged && <span className="k-heard-only" role="status">{say("pages.page", { page: index + 1, all: pages })}</span>;
  return { shown, back, next, label, paged, count };
}
