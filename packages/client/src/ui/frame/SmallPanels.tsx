import { SignalMenu } from "../signals/SignalMenu";
import type { ReactNode } from "react";
import { REACTION_EMOJIS } from "@gammyverse/shared";
import { useWords } from "../words/useWords";
import type { WordKey } from "../words/words";
import { Button, Face, Icon, ListRow, Pages, Panel, PanelPart, Question, StateNote, Switch, type IconName } from "../kit";
import { clock } from "./clock";
import { anyCamera } from "./facePlaces";
import { SeeLarge } from "./Faces";
import { useFrame, useMainPlace, useRoom, useWishes } from "./frameContext";
import { talkCount, talkVoice } from "./talkRoster";
import type { OfficeTool } from "./frameWishes";
import { Loudness } from "./PeoplePanel";
import { InviteContents, MakeLink } from "../workspace/ShareOfficeDialog";

export { StatusPanel as MePanel } from "./StatusPanel";

function InTalk({ id }: { id: string }) {
  const say = useWords(), person = useFrame((state) => state.talk?.people.find((one) => one.id === id));
  const lost = useFrame(state => state.line.state === "lost");
  if (!person) return null;
  const { icon, off, word } = talkVoice(person, lost);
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
export function TalkPanel({ showNames, onShowNames }: { showNames: boolean; onShowNames(on: boolean): void }) {
  const { phone } = useRoom();
  const say = useWords(), wishes = useWishes(), ids = useFrame((state) => state.talk?.people.map((person) => person.id).join("\n") ?? ""), host = useFrame((state) => state.may.hostTalk), mayRecord = useFrame((state) => state.may.record), picture = useFrame(anyCamera), shared = useFrame((state) => state.shared !== null), locked = useFrame((state) => state.talk?.locked ?? null), recording = useFrame((state) => state.talk?.recording ?? null), meeting = useFrame((state) => state.talk?.kind === "meeting");
  const alone = useFrame(talkCount) === 1;
  return <Panel title={say(meeting ? "talk.inMeeting" : "talk.inIt")} sub={say(alone ? "talk.alone" : "voice.onlyMe")} onClose={() => wishes.open(null)}><Pages count="pages">
    {picture && <SeeLarge wide />}
    {!phone && <Switch word={say("talk.showNames")} on={showNames} onChange={onShowNames} />}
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
  const say = useWords(), wishes = useWishes(), close = () => wishes.open(null);
  return <Panel title={say("react")} onClose={close}>
    <SignalMenu emoji={<>
      <div className="f-emoji-grid">{REACTION_EMOJIS.map(emoji =>
        <button key={emoji} type="button" className="k-btn is-quiet f-emoji" aria-label={say(EMOJI_WORDS[emoji])}
          onClick={() => { wishes.react(emoji); close(); }}><span aria-hidden="true">{emoji}</span></button>)}
      </div>
      <Button icon="react" kind="plain" word={say("menu.dance")} onPress={() => { wishes.openTool("dance"); close(); }} />
    </>} />
  </Panel>;
}

export function InvitePanel() {
  const say = useWords(), wishes = useWishes(), invite = useFrame(state => state.invite), allowed = useFrame(state => state.may.invite), main = useMainPlace();
  return <Panel title={say("invite.title")} onClose={() => wishes.open(null)}
    foot={allowed && <MakeLink state={invite} actions={wishes} main={main === "panel"} />}>
    {allowed ? <InviteContents state={invite} actions={wishes} paged /> : <StateNote state="noRight" />}
  </Panel>;
}

const RUN = [["people", "office.members", "members"], ["desk", "office.desks", "desks"], ["map", "office.map", "map"], ["office", "office.name", "name"], ["sound", "office.speakToAll", "speakToAll"], ["trash", "office.delete", "delete"]] as const satisfies readonly (readonly [IconName, WordKey, OfficeTool])[];
export function RunPanel() {
  const say = useWords(), wishes = useWishes(), speak = useFrame((state) => state.may.speakToAll);
  return <Panel title={say("office.run")} before={<Button icon="back" word={say("back")} onPress={() => wishes.open("menu")} />} onClose={() => wishes.open(null)}><Pages count="pages">{RUN.filter(([, , tool]) => tool !== "speakToAll" || speak).map(([icon, word, tool]) => <Button key={tool} wide="start" kind={tool === "delete" ? "danger" : "quiet"} icon={icon} word={say(word)} onPress={() => wishes.runOffice(tool)} />)}</Pages></Panel>;
}

export { ActivitiesPanel as MissedPanel } from "./ActivitiesPanel";

const HELP_SHORTCUTS = [["H", "me.goToMyDesk"], ["F", "menu.backToMe"], ["M", "menu.wholeMap"], ["P", "rail.people"], ["R", "rooms.title"]] as const satisfies readonly (readonly [string, WordKey])[];
const HELP = [["pin", "help.shortcuts", "help.shortcutsHow"], ["walk", "help.walk", "help.walkHow"], ["walk", "help.sprint", "help.sprintHow"], ["pin", "help.travel", "help.travelHow"], ["mic", "help.talk", "help.talkHow"], ["ear", "help.heard", "help.heardHow"], ["search", "help.find", "help.findHow"]] as const satisfies readonly (readonly [IconName, WordKey, WordKey])[];
export function HelpPanel() {
  const say = useWords(), wishes = useWishes(), { phone } = useRoom();
  return <Panel title={say("menu.howItWorks")} onClose={() => wishes.open(null)}><Pages count="pages">{HELP_SHORTCUTS.map(([key, word]) => <div key={key} className="f-who"><span className="f-round"><kbd>{key}</kbd></span><strong>{say(word)}</strong></div>)}{HELP.map(([icon, word, how]): ReactNode => <div key={word} className="f-who"><span className="f-round"><Icon name={icon} /></span><span className="f-grow"><strong>{say(word)}</strong><span>{say(phone && how === "help.walkHow" ? "help.walkPhone" : how)}</span></span></div>)}</Pages></Panel>;
}

/** Stands on the map, so mic and camera can still be pressed while it waits. */
export function LeaveQuestion() {
  const say = useWords(), wishes = useWishes();
  return <div className="f-leave" data-covers-map><Question icon="leave" question={say("leave.question")} text={say("leave.help")} stay={say("leave.stay")} go={say("leave.go")} danger onStay={() => wishes.open(null)} onGo={() => wishes.leaveOffice()} />
    <div className="k-card"><Button wide icon="office" word={say("leave.other")} onPress={() => wishes.otherOffice()} /></div></div>;
}
