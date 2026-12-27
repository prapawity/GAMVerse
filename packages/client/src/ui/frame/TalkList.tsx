import { memo } from "react";
import { Button, Icon } from "../kit";
import { useWords } from "../words/useWords";
import { useFrame, useWishes } from "./frameContext";
import { TALK_LIST_PX } from "./frameRoom";
import type { TalkPerson } from "./frameState";
import { talkRoster, talkVoice } from "./talkRoster";

export function MorePeople({ count }: { count: number }) {
  const say = useWords(), wishes = useWishes();
  return count > 0 ? <Button icon="people" word={say("talk.morePeople", { count })} onPress={() => wishes.open("talk")} /> : null;
}

const TalkRow = memo(function TalkRow({ person, lost }: { person: TalkPerson; lost: boolean }) {
  const say = useWords(), { icon, off, word } = talkVoice(person, lost);
  return <li className={icon === "talking" ? "is-talking" : undefined}>
    <Icon name={icon} off={off} />
    <strong className="k-cut" title={person.name}>{person.name}</strong>
    <span>{say(word)}</span>
  </li>;
});

/** Only the visible rows cover the map. The full panel has the volume controls. */
export function TalkList() {
  const say = useWords(), people = useFrame(state => state.talk?.people), lost = useFrame(state => state.line.state === "lost");
  if (!people?.length) return null;
  const { shown, more } = talkRoster(people);
  return <aside className="f-talk-list k-area" style={{ width: TALK_LIST_PX }} aria-label={say("talk.inIt")}>
    <ul>{shown.map(person => <TalkRow key={person.id} person={person} lost={lost} />)}</ul>
    <MorePeople count={more} />
  </aside>;
}
