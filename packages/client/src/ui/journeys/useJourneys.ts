import { useCallback, useEffect, useMemo, useState } from "react";
import { isSeatOffer, type SeatOffer } from "@gammyverse/shared";
import { JourneyTracker } from "./journeyTracker";
import { createJourneyCommands, type JourneyOptions } from "./journeyCommands";
export type { JourneyOptions } from "./journeyCommands";

/** Every way to let the own person walk, and what they see of it. The office decides; this only asks and shows. */
export function useJourneys({ room, letGoOfKeys }: JourneyOptions) {
  const [tracker] = useState(() => new JourneyTracker());
  const [view, setView] = useState(tracker.view);
  const [seat, setSeat] = useState<SeatOffer>(null);
  const show = useCallback(() => setView(tracker.view), [tracker]);

  useEffect(() => {
    if (view.endsInMs === null) return;
    const timer = setTimeout(() => { tracker.timeUp(); show(); }, view.endsInMs);
    return () => clearTimeout(timer);
  }, [view, tracker, show]);

  const receive = useCallback((payload: unknown) => { const accepted = tracker.receive(payload); if (accepted) show(); return accepted; }, [tracker, show]);
  const reset = useCallback(() => { tracker.reset(); show(); setSeat(null); }, [tracker, show]);

  // Both options read refs, so the first ones stay right.
  const commands = useMemo(() => createJourneyCommands(tracker, { room, letGoOfKeys }, show), []);
  const receiveSeat = useCallback((payload: unknown) => { if (isSeatOffer(payload)) setSeat(payload); }, []);
  return { view, seat, receive, receiveSeat, reset, ...commands };
}
