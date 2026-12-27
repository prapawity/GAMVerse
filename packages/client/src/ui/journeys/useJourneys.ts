import { useCallback, useEffect, useMemo, useState } from "react";
import { SIT_EVENT, STAND_EVENT, isSeatOffer, type Position, type SeatOffer } from "@gammyverse/shared";
import { JourneyTracker } from "./journeyTracker";

type JourneyRoom = { send(event: string, payload: unknown): void };
export type JourneyOptions = {
  room(): JourneyRoom | null | undefined;
  /** Held keys would stop the walk again at once. */
  letGoOfKeys(): void;
};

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

  const receive = useCallback((payload: unknown) => { if (tracker.receive(payload)) show(); }, [tracker, show]);
  const reset = useCallback(() => { tracker.reset(); show(); setSeat(null); }, [tracker, show]);

  const commands = useMemo(() => {
    /** `send` gives the press its number; false when it could not be sent. */
    const ask = (destination: Position | null, send: (requestId: string) => boolean, deskId?: string): boolean => {
      const requestId = crypto.randomUUID();
      if (!tracker.ask(requestId, destination, deskId)) return false;
      letGoOfKeys();
      const sent = send(requestId);
      if (!sent) tracker.reset();
      show();
      return sent;
    };
    const tell = (event: string, payload: object, destination: Position | null = null, deskId?: string) => ask(destination, requestId => {
      const office = room();
      office?.send(event, { ...payload, requestId });
      return Boolean(office);
    }, deskId);
    return {
      ask,
      toPlace: ({ x, z }: Position) => tell("auto-move", { x, z }, { x, z }),
      toPerson: (targetSessionId: string) => tell("auto-move-to-player", { targetSessionId }),
      toDesk: (deskId: string) => tell("return-to-desk", { deskId }, null, deskId),
      sit: (seatId: string) => tell(SIT_EVENT, { seatId }),
      stand: () => { room()?.send(STAND_EVENT, {}); },
      stop: () => { room()?.send("auto-move-cancel", {}); tracker.stop(); show(); },
      close: () => { tracker.close(); show(); },
      leftTalk: () => { tracker.leftTalk(); show(); },
    };
    // Both options read refs, so the first ones stay right.
  }, []);
  const receiveSeat = useCallback((payload: unknown) => { if (isSeatOffer(payload)) setSeat(payload); }, []);
  return { view, seat, receive, receiveSeat, reset, ...commands };
}
