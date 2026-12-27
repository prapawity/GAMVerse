import { SignalMenu } from "../signals/SignalMenu";
import type { ReactNode } from "react";
import { REACTION_EMOJIS } from "@gammyverse/shared";
import { useWords } from "../words/useWords";
import type { WordKey } from "../words/words";
import { Button, Face, Icon, ListRow, Pages, Panel, PanelPart, PERSON_STATE_WORDS, Question, StateIcon, StateNote, Switch, Choice, type IconName, type PersonState } from "../kit";
import { clock } from "./clock";
import { anyPicture, SeeLarge } from "./Faces";
import { useFrame, useMainPlace, useRoom, useWishes } from "./frameContext";
import type { TalkPerson } from "./frameState";
import type { OfficeTool } from "./frameWishes";
import { Loudness } from "./PeoplePanel";
import { useState } from "react";

const MY_STATES = ["free", "busy", "meeting", "lunch", "coffee", "soon", "away"] as const satisfies readonly PersonState[];

/** My state, and what belongs only to me. */
export function MePanel() {
  const say = useWords(), wishes = useWishes(), { low } = useRoom(), me = useFrame((state) => state.me), close = () => wishes.open(null);
  return <Panel title={say("rail.me")} sub={low ? undefined : [me.name, me.job].filter(Boolean).join(" · ")} onClose={close}><Pages count="pages">
    <h3 className="f-heading">{say("me.freeOrBusy")}</h3>
    {MY_STATES.map((state) => <ListRow key={state} picture={<StateIcon state={state} />} name={say(PERSON_STATE_WORDS[state])} chosen={state === me.state} after={state === me.state && <Icon name="tick" />} onPress={() => wishes.setMyState(state)} />)}
    <div className="f-two">
      {me.hasDesk && me.atDesk && <Button icon="desk" word={say("desk.giveBack")} onPress={() => wishes.giveDeskBack()} />}
      {me.hasDesk && !me.atDesk && <Button icon="desk" word={say("me.goToMyDesk")} onPress={() => wishes.goToMyDesk()} />}
      <Button icon="person" word={say("me.changeFigure")} onPress={() => wishes.account("figure")} />
      <Button icon="notes" word={say("me.notes")} onPress={() => wishes.account("notes")} />
      <Button wide icon="sound" off={!me.hearsNobody} word={say(me.hearsNobody ? "voice.hearAgain" : "voice.stopHearing")} onPress={() => wishes.hearOthers(me.hearsNobody)} />
    </div>
  </Pages></Panel>;
}

const voice = (person: TalkPerson): { icon: IconName; off?: boolean; word: WordKey & `tile.${string}` } =>
  person.lineLost ? { icon: "line", off: true, word: "tile.lineLost" } : person.notListening ? { icon: "ear", off: true, word: "tile.notListening" } : person.talking ? { icon: "talking", word: "tile.talking" } : person.handUp ? { icon: "hand", word: "tile.handUp" } : person.mic ? { icon: "mic", word: "tile.micOn" } : { icon: "mic", off: true, word: "tile.micOff" };

function InTalk({ id }: { id: string }) {
  const say = useWords(), person = useFrame((state) => state.talk?.people.find((one) => one.id === id));
  if (!person) return null;
  const { icon, off, word } = voice(person);
  return <div className="f-who"><Face picture={person.picture} /><span className="f-grow"><strong>{person.name}</strong><span className="k-state-line"><Icon name={icon} off={off} />{say(word)}</span></span><Loudness id={id} name={person.name} loudness={person.loudness} /></div>;
}

/** What the room offers while nobody else is in it. With others it stands in the panel of the talk. */
export function MyRoom() {
  const say = useWords(), wishes = useWishes(), room = useFrame((state) => state.talk ? null : state.myRoom ?? null), record = useFrame((state) => state.may.record);
  if (!room) return null;
  return <PanelPart title={room.name}>
    {room.locked !== null && <Switch word={say("host.lock")} help={say("host.lockHelp")} on={room.locked} onChange={wishes.lockRoom} />}
    {room.meeting && <div className="f-two"><Button icon="notes" word={say("rooms.notes")} onPress={() => wishes.roomNotes()} /><Button icon="link" word={say("copyLink")} onPress={() => wishes.copyRoomLink()} /></div>}
    {record && <Button wide icon="record" word={say("host.record")} onPress={() => wishes.record(true)} />}
  </PanelPart>;
}

/** Everybody in the talk, how loud I hear each, and the tools of the one who leads. */
export function TalkPanel() {
  const say = useWords(), wishes = useWishes(), ids = useFrame((state) => state.talk?.people.map((person) => person.id).join("\n") ?? ""), host = useFrame((state) => state.may.hostTalk), mayRecord = useFrame((state) => state.may.record), picture = useFrame(anyPicture), shared = useFrame((state) => state.shared !== null), locked = useFrame((state) => state.talk?.locked ?? null), recording = useFrame((state) => state.talk?.recording ?? null), meeting = useFrame((state) => state.talk?.kind === "meeting");
  return <Panel title={say(meeting ? "talk.inMeeting" : "talk.inIt")} sub={say("voice.onlyMe")} onClose={() => wishes.open(null)}><Pages count="pages">
    {picture && <SeeLarge wide />}
    {ids.split("\n").filter(Boolean).map((id) => <InTalk key={id} id={id} />)}
    {meeting && <div className="f-two"><Button icon="notes" word={say("rooms.notes")} onPress={() => wishes.roomNotes()} /><Button icon="link" word={say("copyLink")} onPress={() => wishes.copyRoomLink()} /></div>}
    {(host || mayRecord || locked !== null) && <PanelPart title={say("host.tools")}>{host && <div className="f-two"><Button icon="mic" off word={say("host.allMicsOff")} onPress={() => wishes.allMicsOff()} /><Button icon="camera" off word={say("host.allCamerasOff")} onPress={() => wishes.allCamerasOff()} />{shared && <Button icon="share" off word={say("host.allScreensOff")} onPress={() => wishes.allScreensOff()} />}</div>}
      {locked !== null && <Switch word={say("host.lock")} help={say("host.lockHelp")} on={locked} onChange={wishes.lockRoom} />}
      {/* Only the computer that records can stop it. */}
      {recording && !recording.mine ? <p className="k-problem" role="status"><Icon name="record" />{say("host.whoRecords", { name: recording.name })}</p>
        : mayRecord && <Button wide icon="record" word={say(recording ? "host.stopRecording" : "host.record")} onPress={() => wishes.record(!recording)} />}</PanelPart>}
  </Pages></Panel>;
}

const EMOJI_WORDS = { "👍": "react.good", "👏": "react.clap", "❤️": "react.love", "😂": "react.funny", "🎉": "react.party", "👋": "people.wave" } as const satisfies Record<(typeof REACTION_EMOJIS)[number], WordKey>;
export function ReactPanel() {
  const say = useWords(), wishes = useWishes(), inTalk = useFrame((state) => state.talk !== null), handUp = useFrame((state) => state.me.handUp ?? false);
  return <Panel title={say("react")} onClose={() => wishes.open(null)}><SignalMenu emoji={<div className="f-two">{!inTalk && <Button icon="hand" word={say(handUp ? "hand.down" : "hand.up")} onPress={() => { wishes.raiseHand(!handUp); wishes.open(null); }} />}<Button icon="react" word={say("menu.dance")} onPress={() => { wishes.openTool("dance"); wishes.open(null); }} />{REACTION_EMOJIS.map((emoji) => <button key={emoji} type="button" className="k-btn is-quiet f-emoji" onClick={() => { wishes.react(emoji); wishes.open(null); }}><span aria-hidden="true">{emoji}</span>{say(EMOJI_WORDS[emoji])}</button>)}</div>} /></Panel>;
}

export function InvitePanel() {
  const say = useWords(), wishes = useWishes(), invite = useFrame((state) => state.invite), main = useMainPlace(), [kind, setKind] = useState<"once" | "many">("once"), look = main === "panel" ? "main" : "quiet";
  return <Panel title={say("invite.title")} onClose={() => wishes.open(null)} foot={invite.link ? <Button wide kind={look} icon="copy" word={say("copyLink")} onPress={() => wishes.copyLink()} /> : <Button wide kind={look} icon="link" word={say("invite.make")} busy={invite.busy} onPress={() => wishes.makeLink(kind)} />}>
    <p className="f-text">{say("invite.help")}</p>
    {invite.link ? <PanelPart title={say("invite.ready")}><p className="f-link">{invite.link}</p></PanelPart> : <Choice<"once" | "many"> nameShown name={say("invite.who")} value={kind} onChoose={setKind} answers={[{ value: "once", word: say("invite.once") }, { value: "many", word: say("invite.many") }]} />}
    {invite.link && <Button wide icon="link" word={say("invite.make")} busy={invite.busy} onPress={() => wishes.makeLink("once")} />}
    <Button wide icon="lock" word={say("invite.links")} onPress={() => wishes.openTool("links")} />
    {invite.problem && <p className="k-problem" role="alert"><Icon name="warn" />{invite.problem}</p>}
  </Panel>;
}

const RUN = [["people", "office.members", "members"], ["desk", "office.desks", "desks"], ["map", "office.map", "map"], ["office", "office.name", "name"], ["sound", "office.speakToAll", "speakToAll"], ["trash", "office.delete", "delete"]] as const satisfies readonly (readonly [IconName, WordKey, OfficeTool])[];
export function RunPanel() {
  const say = useWords(), wishes = useWishes(), speak = useFrame((state) => state.may.speakToAll);
  return <Panel title={say("office.run")} before={<Button icon="back" word={say("back")} onPress={() => wishes.open("menu")} />} onClose={() => wishes.open(null)}><Pages count="pages">{RUN.filter(([, , tool]) => tool !== "speakToAll" || speak).map(([icon, word, tool]) => <Button key={tool} wide="start" icon={icon} word={say(word)} onPress={() => wishes.runOffice(tool)} />)}</Pages></Panel>;
}

export function MissedPanel() {
  const say = useWords(), wishes = useWishes(), missed = useFrame((state) => state.missed);
  return <Panel title={say("menu.missed")} onClose={() => wishes.open(null)}>{missed.state !== "ready" ? <StateNote state={missed.state} /> : missed.items.length === 0 ? <StateNote state="empty" title={say("missed.none")} text={say("missed.noneHelp")} />
    : <Pages>{missed.items.map((entry) => <ListRow key={entry.id} picture={entry.picture ? <Face picture={entry.picture} /> : <span className="f-round"><Icon name={entry.icon ?? "bell"} /></span>} name={entry.text} sub={entry.sub} after={<time className="f-when">{clock(entry.atMs)}</time>} onPress={() => { if (entry.person) { wishes.choose(entry.person); wishes.open("people"); } }} />)}</Pages>}</Panel>;
}

const HELP_SHORTCUTS = [["H", "me.goToMyDesk"], ["F", "menu.backToMe"], ["M", "menu.wholeMap"], ["P", "rail.people"], ["R", "rooms.title"]] as const satisfies readonly (readonly [string, WordKey])[];
const HELP = [["pin", "help.shortcuts", "help.shortcutsHow"], ["walk", "help.walk", "help.walkHow"], ["chair", "help.chair", "help.chairHow"], ["chair", "help.autoChair", "help.autoChairHow"], ["mic", "help.talk", "help.talkHow"], ["ear", "help.heard", "help.heardHow"], ["search", "help.find", "help.findHow"]] as const satisfies readonly (readonly [IconName, WordKey, WordKey])[];
export function HelpPanel() {
  const say = useWords(), wishes = useWishes(), chair = useFrame((state) => state.map.chairRide !== null);
  return <Panel title={say("menu.howItWorks")} onClose={() => wishes.open(null)}><Pages count="pages">{HELP_SHORTCUTS.map(([key, word]) => <div key={key} className="f-who"><span className="f-round"><kbd>{key}</kbd></span><strong>{say(word)}</strong></div>)}{HELP.filter(([icon]) => icon !== "chair" || chair).map(([icon, word, how]): ReactNode => <div key={word} className="f-who"><span className="f-round"><Icon name={icon} /></span><span className="f-grow"><strong>{say(word)}</strong><span>{say(how)}</span></span></div>)}</Pages></Panel>;
}

/** Stands on the map, so mic and camera can still be pressed while it waits. */
export function LeaveQuestion() {
  const say = useWords(), wishes = useWishes();
  return <div className="f-leave" data-covers-map><Question icon="leave" question={say("leave.question")} text={say("leave.help")} stay={say("leave.stay")} go={say("leave.go")} danger onStay={() => wishes.open(null)} onGo={() => wishes.leaveOffice()} />
    <div className="k-card"><Button wide icon="office" word={say("leave.other")} onPress={() => wishes.otherOffice()} /></div></div>;
}
