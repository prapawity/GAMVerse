import { useEffect, useState } from "react";
import { Button } from "../kit";
import { useWords } from "../words/useWords";
import { permissionWord, refusedAnswer, type AskedFor, type Permission, type PermissionAnswer } from "./permissionAnswer";

const DEVICES = ["microphone", "camera"] as const;
type Device = (typeof DEVICES)[number];
const unsupported = () => new DOMException("not supported", "NotSupportedError");

/** Opens the device for a moment, because only that makes the browser ask. */
async function ask(kind: AskedFor): Promise<void> {
  const media = navigator.mediaDevices;
  if (kind === "screen" ? !media?.getDisplayMedia : !media?.getUserMedia) throw unsupported();
  const stream = await (kind === "screen" ? media.getDisplayMedia({ video: true, audio: false }) : media.getUserMedia(kind === "microphone" ? { audio: true } : { video: true }));
  for (const track of stream.getTracks()) track.stop();
}
/** Not every browser answers this question; then the state stays unknown until somebody presses "Allow it". */
const look = (kind: Device): Promise<Permission> => Promise.resolve().then(() => navigator.permissions.query({ name: kind } as unknown as PermissionDescriptor)).then(({ state }) => state, () => "unknown" as const);

/** May this page use mic, camera and screen: what the browser says now, and the button that asks. */
export function PermissionSettings() {
  const say = useWords(), [now, setNow] = useState<Readonly<Record<Device, Permission>>>({ microphone: "unknown", camera: "unknown" }), [asking, setAsking] = useState<AskedFor | null>(null), [answer, setAnswer] = useState<PermissionAnswer & { of: AskedFor } | null>(null);
  useEffect(() => {
    let open = true;
    for (const kind of DEVICES) void look(kind).then((permission) => { if (open) setNow((known) => ({ ...known, [kind]: permission })); });
    return () => { open = false; };
  }, []);
  const press = async (kind: AskedFor) => {
    setAsking(kind); setAnswer(null);
    const got: PermissionAnswer = await ask(kind).then(() => kind === "screen" ? { say: "set.shareWorks" } : { say: "set.nowAllowed", now: "granted" }, (cause: unknown) => refusedAnswer(kind, cause instanceof DOMException ? cause.name : ""));
    if (kind !== "screen" && got.now) setNow((known) => ({ ...known, [kind]: got.now! }));
    setAnswer({ ...got, of: kind }); setAsking(null);
  };
  const told = (kind: AskedFor) => answer?.of === kind && <p role="status" className={answer.say === "set.nowAllowed" ? "k-heard-only" : undefined}>{say(answer.say)}</p>;
  return <><p>{say("set.permissionsText")}</p>
    {DEVICES.map((kind) => <section key={kind} className="calm-part"><div className="calm-line"><span>{say(kind === "microphone" ? "settings.mic" : "settings.camera")}<small>{say(permissionWord(now[kind]))}</small></span>
      {now[kind] !== "granted" && <Button icon="lock" word={say(now[kind] === "denied" ? "set.checkAgain" : "set.allow")} busy={asking !== null} onPress={() => void press(kind)} />}</div>{told(kind)}</section>)}
    <section className="calm-part"><div className="calm-line"><span>{say("set.shareScreen")}<small>{say("set.shareAsks")}</small></span><Button icon="share" word={say("set.shareTry")} busy={asking !== null} onPress={() => void press("screen")} /></div>{told("screen")}</section>
    {Object.values(now).includes("denied") && answer?.say !== "set.blockedHelp" && <p>{say("set.blockedHelp")}</p>}
  </>;
}
