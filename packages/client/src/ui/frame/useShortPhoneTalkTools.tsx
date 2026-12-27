import { Button } from "../kit";
import { useWords } from "../words/useWords";
import { useFrame, useRoom, useWishes } from "./frameContext";
import { shortPhoneTalkActionsAvailable } from "./shortPhoneTalkTools";
import { hasCompactPhoneTools } from "./frameRoom";

/** The existing menu keeps actions reachable when the short media bar has four controls. */
export function useShortPhoneTalkTools() {
  const room = useRoom(), say = useWords(), wishes = useWishes();
  const line = useFrame(state => state.line.state);
  const chair = useFrame(state => state.map.chairRide);
  const paired = useFrame(state => state.places.some(place => place.teamNumber !== undefined));
  const kind = useFrame(state => state.talk?.kind), handUp = useFrame(state => state.talk?.myHandUp ?? false);
  if (!paired || !hasCompactPhoneTools(room, window.innerWidth, window.innerHeight)) return null;
  return [
    ...(shortPhoneTalkActionsAvailable(Boolean(kind), line) ? [
      <Button key="hand" wide="start" icon="hand" word={say(handUp ? "hand.down" : "hand.up")} onPress={() => wishes.raiseHand(!handUp)} />,
      <Button key="react" wide="start" icon="react" word={say("react.short")} onPress={() => wishes.open("react")} />,
      <Button key="talk" wide="start" icon="inTalk" word={say(kind === "meeting" ? "talk.inMeetingShort" : "talk.inIt")} onPress={() => wishes.open("talk")} />,
    ] : []),
    ...(chair?.state === "unavailable" ? [<p key="chair">{say("chair.roll")} · {chair.why}</p>] : []),
    <Button key="me" wide="start" icon="people" word={say("rail.me")} onPress={() => wishes.open("me")} />,
  ];
}
