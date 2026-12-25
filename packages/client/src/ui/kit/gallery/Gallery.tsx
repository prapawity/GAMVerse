import { useState } from "react";
import { CalmSwitch, LanguageChoice, LetterChoice, LightSetting } from "../../settings/ScreenSettings";
import { useWords } from "../../words/useWords";
import { ICONS } from "../icons";
import { Badge, Bar, BarButton, barWord, BarLine, BarLines, Button, CameraTile, Card, Choice, Confirmation, Icon, NameTag, Pages, Panel, PanelPart, PersonRow, PersonStateLine, Question, Rail, RailGap, RailItem, SearchField, StateNote, Switch, TextField, type BarState, type IconName, type MissingState, type PersonState } from "..";

type Door = "people" | "chat" | "rooms" | "menu" | null;
const STATES: readonly PersonState[] = ["free", "busy", "meeting", "lunch", "coffee", "soon", "away", "off"];
const MISSING: readonly MissingState[] = ["loading", "empty", "failed", "offline", "noRight"];
const NEXT: Record<BarState, BarState> = { off: "on", on: "lost", lost: "blocked", blocked: "off" };
const NAMES = ["วิชัย ทองดี", "มานี รักเรียน", "Thana Wongthai", "ปรียา แสงจันทร์", "Kamon Poonsap", "นภา ฟ้าใส", "จิราพร มั่นคง", "Surachai Boonma", "ลลิตา งามตา", "ประเสริฐ สวนงาม", "Malee Duangdee", "ก้องภพ เรืองศรี", "อรทัย นาคำ", "สมชาย พึ่งพา"];
const noop = () => {};

export function Gallery() {
  const say = useWords();
  const [door, setDoor] = useState<Door>("people"), [search, setSearch] = useState(""), [picked, setPicked] = useState(-1), [tab, setTab] = useState("here");
  const [mic, setMic] = useState<BarState>("off"), [camera, setCamera] = useState<BarState>("on"), [asking, setAsking] = useState(false), [deleted, setDeleted] = useState(false), [presses, setPresses] = useState(0), [draft, setDraft] = useState("");
  const people = NAMES.map((name, id) => ({ id, name, state: STATES[id % STATES.length] })).filter(({ name }) => name.toLowerCase().includes(search.trim().toLowerCase()));
  const micWords = { off: say("mic.turnOn"), on: say("mic.turnOff"), blocked: say("mic.blocked") }, cameraWords = { off: say("camera.turnOn"), on: say("camera.turnOff"), blocked: say("camera.blocked") };
  const close = () => setDoor(null), first = picked >= 0 ? NAMES[picked].split(" ")[0] : "";
  return <div className="k-gallery">
    <Rail name={say("rail.name")}>
      <RailItem icon="office" word={say("rail.office")} chosen={!door} onPress={close} />
      <RailItem icon="people" word={say("rail.people")} chosen={door === "people"} onPress={() => setDoor("people")} />
      <RailItem icon="chat" word={say("rail.chat")} chosen={door === "chat"} count={3} countName={say("badge.messages", { count: 3 })} onPress={() => setDoor("chat")} />
      <RailItem icon="calendar" word={say("rail.rooms")} chosen={door === "rooms"} onPress={() => setDoor("rooms")} />
      <RailGap /><RailItem icon="menu" word={say("rail.menu")} chosen={door === "menu"} onPress={() => setDoor("menu")} />
    </Rail>
    {door === "people" && <Panel key="people" title={say("rail.people")} onClose={close} foot={picked >= 0 && <Button kind="main" wide icon="walk" word={say("people.walkTo", { name: first })} onPress={noop} />}>
      <SearchField label={say("people.search")} value={search} first onChange={setSearch} />
      <Choice<string> name={say("rail.people")} look="tabs" value={tab} onChoose={setTab} answers={[{ value: "here", word: say("people.hereNow"), sub: "64" }, { value: "team", word: say("people.myTeam"), sub: "18" }, { value: "all", word: say("people.everybody"), sub: "100" }]} />
      {people.length === 0 ? <StateNote state="empty" title={say("people.noneFound")} /> : <Pages>{people.map(({ id, name, state }) => <PersonRow key={id} name={name} job="นักวิเคราะห์งบประมาณ" picture="/favicon.svg" state={state} search={search} opens chosen={picked === id} onPress={() => setPicked(picked === id ? -1 : id)}>
        <PersonStateLine state={state} more={say("rooms.today")} /><Button icon="bell" word={say("people.askToCome")} onPress={noop} /><Button icon="letter" word={say("people.write")} onPress={noop} />
      </PersonRow>)}</Pages>}
    </Panel>}
    {door === "chat" && <Panel key="chat" title={say("rail.chat")} sub={NAMES[0]} before={<Button icon="back" word={say("back")} onPress={close} />} onClose={close} foot={<Button kind="main" wide icon="send" word={say("chat.send")} why={draft ? undefined : say("chat.none")} onPress={noop} />}>
      <TextField label={say("chat.message")} rows={3} value={draft} hint={say("people.writeTo", { name: "วิชัย" })} first onChange={setDraft} />
      <TextField label={say("office.name")} value="GAM" problem={say("state.failed")} onChange={noop} />
    </Panel>}
    {door === "rooms" && <Panel key="rooms" title={say("rooms.title")} width="wide" onClose={close}>
      <Pages look="tiles">{(Object.keys(ICONS) as IconName[]).map((name) => <Button key={name} wide icon={name} word={name} onPress={noop} />)}</Pages>
    </Panel>}
    {door === "menu" && <Panel key="menu" title={say("settings")} width="wide" onClose={close} foot={<><span>{say("settings.atOnce")}</span><Button kind="main" icon="tick" word={say("done")} onPress={close} /></>}>
      <Pages count="pages"><PanelPart><LetterChoice /></PanelPart><PanelPart><LanguageChoice /></PanelPart><PanelPart><LightSetting /></PanelPart><PanelPart><CalmSwitch /></PanelPart><PanelPart title={say("settings.sound")}><Switch word={say("settings.lessNoise")} help={say("settings.lessNoiseHelp")} on={mic === "on"} onChange={(on) => setMic(on ? "on" : "off")} /><Switch word={say("settings.messageSound")} on={false} why={say("mic.blockedHelp")} onChange={noop} /></PanelPart></Pages>
    </Panel>}
    <main className="k-gallery-map" onClick={(event) => { if (event.target === event.currentTarget) setPresses(presses + 1); }} data-presses={presses}>
      <div className="k-area k-gallery-tags"><NameTag name={say("tile.me")} look="me" /><NameTag name="มานี" look="live" icon="talking" /><NameTag name="วิชัย" look="pick" state="free" /><NameTag name="Preeya" icon="mic" off />{STATES.map((state) => <NameTag key={state} name={state} state={state} />)}</div>
      <div className="k-area"><Button kind="main" icon="tick" word={say("rooms.bookThis")} onPress={noop} /><Button icon="copy" word={say("copyLink")} onPress={noop} /><Button kind="danger" icon="trash" word={say("furnish.delete")} onPress={() => setDeleted(true)} /><Button icon="lock" word={say("host.lock")} why={say("state.noRight")} onPress={noop} /><Button icon="save" word={say("furnish.save")} busy onPress={noop} /><Button icon="leave" word={say("menu.leaveOffice")} onPress={() => setAsking(true)} /><Badge count={140} name="140" /></div>
      {asking && <Question icon="leave" question={say("leave.question")} text={say("furnish.notSaved")} stay={say("leave.stay")} go={say("leave.go")} goIcon="leave" danger onStay={() => setAsking(false)} onGo={() => setAsking(false)} />}
      {deleted && <Confirmation text={say("furnish.deleted", { name: "โต๊ะ" })} onUndo={() => setDeleted(false)} onDone={() => setDeleted(false)} />}
      <div className="k-area">{MISSING.map((state) => <StateNote key={state} state={state} onTryAgain={noop} />)}</div>
      <Card title={say("rooms.today")}><Icon name="calendar" /></Card>
    </main>
    <aside className="k-gallery-faces"><CameraTile name="มานี" voice="talking"><img src="/app-icon-512.png" alt="" /></CameraTile><CameraTile name="Thana" voice="micOff" face="/favicon.svg" /><CameraTile name="วิชัย" voice="handUp" lineLost><img src="/app-icon-512.png" alt="" /></CameraTile><CameraTile name={say("tile.meCameraOff")} voice="micOn" /></aside>
    <Bar name={say("bar.name")}>
      <BarButton icon="mic" state={mic} word={barWord(mic, micWords)} words={Object.values(micWords)} why={mic === "blocked" ? say("mic.blockedHelp") : undefined} onPress={() => setMic(NEXT[mic])} />
      <BarButton icon="camera" state={camera} word={barWord(camera, cameraWords)} words={Object.values(cameraWords)} onPress={() => setCamera(NEXT[camera])} />
      <BarButton icon="share" word={say("share.start")} words={[say("share.stop")]} onPress={noop} />
      <BarLines><BarLine icon="ear" look={mic === "on" ? "yes" : mic === "lost" ? "problem" : "no"} words={mic === "on" ? say("heard.by", { count: 5 }) : say("heard.nobody")} all={[say("heard.nobody"), say("heard.by", { count: 100 })]} /><BarLine icon="eye" look={camera === "on" ? "yes" : camera === "lost" ? "problem" : "no"} words={camera === "on" ? say("seen.by", { count: 5 }) : say("seen.nobody")} all={[say("seen.nobody"), say("seen.by", { count: 100 })]} /></BarLines>
      <BarButton icon="hand" word={say("hand.up")} words={[say("hand.down")]} onPress={noop} /><BarButton icon="react" word={say("react")} onPress={noop} /><BarButton icon="leave" kind="danger" word={say("talk.leave")} onPress={noop} /><BarButton icon="walk" kind="main" side word={say("rooms.goThere")} onPress={noop} />
    </Bar>
  </div>;
}
