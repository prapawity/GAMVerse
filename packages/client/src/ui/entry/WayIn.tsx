import { EntryScrollHint } from "./EntryScrollHint";
import { Button, Switch } from "../kit";
import { DeviceCheck, type DeviceCheckProps } from "../settings/DeviceCheck";
import { useWords } from "../words/useWords";
import { EntryCard, EntryProblem } from "./EntryPage";

interface WayInProps { office: string; devices: DeviceCheckProps; skip: boolean; busy: boolean; error: string | null; onSkip(skip: boolean): void; onBack(): void; onGo(): void }

/** The last page before the office: try mic and camera, or go in at once. Both buttons stay in sight, and nothing lies over them. */
export function WayIn({ office, devices, skip, busy, error, onSkip, onBack, onGo }: WayInProps) {
  const say = useWords();
  return <main className="e-middle e-way-in"><EntryCard wide title={say("wayIn.title", { office })} sub={say("wayIn.quiet")} foot={<><EntryScrollHint /><Button icon="back" word={say("back")} busy={busy} onPress={onBack} /><Button kind="main" icon="right" word={say("wayIn.go")} busy={busy} onPress={onGo} /></>}>
    {error && <EntryProblem text={error} />}
    <p>{say("wayIn.check")}</p>
    <DeviceCheck {...devices} entryAside={<Switch word={say("wayIn.skip")} help={say("wayIn.skipHelp")} on={skip} onChange={onSkip} />} />
  </EntryCard></main>;
}
