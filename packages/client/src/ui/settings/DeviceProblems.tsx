import { useEffect, useRef } from "react";
import { EntryProblem } from "../entry/EntryPage";
import { Button } from "../kit";
import { useWords } from "../words/useWords";
import { deviceNews, type DeviceFaults } from "./deviceState";

/** Which devices do not work, how to allow them, and the button that checks again. `tries` counts the checks, so that the same answer is read out again. */
export function DeviceProblems({ faults, tries, onAgain }: { faults: DeviceFaults; tries: number; onAgain(): void }) {
  const say = useWords(), place = useRef<HTMLDivElement>(null), { problems, help } = deviceNews(faults), told = problems.join();
  // All of it comes into sight: the way out stands below the problems, and the fixed buttons of the page would hide it.
  useEffect(() => { place.current?.scrollIntoView({ block: "nearest" }); }, [told, tries]);
  return <div ref={place} className="e-problems">
    {problems.map((problem) => <EntryProblem key={`${problem} ${tries}`} text={say(problem)} />)}
    {help && <p>{say(help)}</p>}
    <Button wide icon="turn" word={say("set.checkAgain")} onPress={onAgain} />
  </div>;
}
