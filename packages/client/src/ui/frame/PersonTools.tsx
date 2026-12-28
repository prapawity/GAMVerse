import { useEffect, useRef } from "react";
import { Icon, type IconName } from "../kit";
import { IconButton } from "../kit/IconButton";
import { useWords } from "../words/useWords";
import { useFrame, useWishes } from "./frameContext";
import type { Person } from "./frameState";
import { personToolGroups, type PersonTool } from "./personToolGroups";
import "./personTools.css";
export const LOUDNESS = { step: .25, most: 1.5 };
/** Actions keep one place: personal audio, navigation, contact and current-session media. */
export function PersonTools({ person, onBack }: { person: Person; onBack(): void }) {
  const say = useWords(), wishes = useWishes(), back = useRef<HTMLButtonElement>(null);
  const partner = useFrame(state => state.talk?.people.find(one => one.id === person.id));
  const shares = useFrame(state => state.shared?.by === person.id), mayAsk = useFrame(state => state.may.speakToAll);
  const groups = personToolGroups(person, partner, shares, mayAsk);
  useEffect(() => { back.current?.focus(); }, []);
  const actions: Record<PersonTool, { icon: IconName; word: string; off?: boolean; pressed?: boolean; run(): void }> = {
    follow: { icon: "walk", word: say(person.followed ? "people.stopFollowing" : "people.followShort"), pressed: person.followed === true, run: () => wishes.follow(person.followed ? null : person.id) },
    desk: { icon: "desk", word: say("people.goToDesk"), run: () => wishes.goToDeskOf(person.id) },
    map: { icon: "pin", word: say("people.showOnMap"), run: () => wishes.showOnMap(person.id) },
    meet: { icon: "calendar", word: say("meet.ask"), run: () => wishes.meetInRoom(person.id) },
    speak: { icon: "sound", word: say(person.speaksToAll ? "speak.stop" : "people.askToSpeakToAll"), pressed: person.speaksToAll === true, run: () => wishes.askToSpeakToAll(person.id) },
    large: { icon: "closer", word: say("faces.large"), run: () => { wishes.seeLarge({ person: person.id }); wishes.open(null); } },
    mic: { icon: "mic", off: true, word: say("host.micOffOf"), run: () => wishes.turnOff(person.id, "microphone") },
    camera: { icon: "camera", off: true, word: say("host.cameraOffOf"), run: () => wishes.turnOff(person.id, "camera") },
    share: { icon: "share", off: true, word: say("host.shareOffOf"), run: () => wishes.turnOff(person.id, "screen_share") },
  };
  const group = (tools: readonly PersonTool[], label: string, icons = false) => tools.length > 0 && <div className={`f-person-tool-group${icons ? " is-icons" : ""}`} role="group" aria-label={label}>{tools.map(key => {
    const action = actions[key];
    return <button key={key} type="button" className={icons ? "k-tool-button" : "k-btn is-plain f-person-tool"} aria-label={action.word} aria-pressed={action.pressed} onClick={action.run}>
      <Icon name={action.icon} off={action.off} />{icons ? <span className="k-tool-hint" aria-hidden="true">{action.word}</span> : <span>{action.word}</span>}
    </button>;
  })}</div>;
  return <div className="f-person-tools">
    <div className="f-person-tools-back"><button ref={back} type="button" className="k-tool-button" aria-label={say("back")} onClick={onBack}><Icon name="back" /><span className="k-tool-hint" aria-hidden="true">{say("back")}</span></button></div>
    {partner && <Loudness id={person.id} name={person.name} loudness={partner.loudness} />}
    {group(groups.navigation, say("people.navigationTools"))}
    {group(groups.contact, say("people.contactTools"))}
    {group(groups.media, say("people.sessionTools"), true)}
  </div>;
}
/** Local listening volume never changes the colleague's microphone. */
export function Loudness({ id, name, loudness }: { id: string; name: string; loudness: number }) {
  const say = useWords(), wishes = useWishes();
  const set = (by: number) => () => wishes.setLoudness(id, Math.min(LOUDNESS.most, Math.max(0, loudness + by * LOUDNESS.step)));
  return <div className="f-person-volume" role="group" aria-label={say("people.howLoudOf", { name })}>
    <Icon name="sound" /><span className="f-person-volume-value" role="status">{say("voice.percent", { count: Math.round(loudness * 100) })}</span>
    <IconButton icon="minus" word={say("voice.quieter")} stopped={loudness <= 0} onPress={set(-1)} />
    <IconButton icon="plus" word={say("voice.louder")} stopped={loudness >= LOUDNESS.most} onPress={set(1)} />
  </div>;
}
