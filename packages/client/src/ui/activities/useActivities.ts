import { useWords } from "../words/useWords";
import { basketballAim } from "./basketballAim";
import { activityKeyAction, activityWorldFocused, isRacketSport } from "./activityInput";
import { useEffect, useRef, useState, type MutableRefObject } from "react";
import {
  activityFeature,
  golfCanPutt,
  activityLocalPosition,
  tennisInReach,
  badmintonInReach,
  pingpongInReach,
  pingpongAtEnd,
  type ActivityCommand,
  type ActivitySnapshot,
  type ActivityState,
  type RoomLayout,
} from "@gammyverse/shared";
import type { ChatTransport } from "../social/chatTypes";
import { nearestActivity } from "./activityView";
import { useActivityFlags } from "./useActivityFlags";
import { useKartInput } from "./useKartInput";
const NEARBY_POLL_MS = 200;
type Inputs = {
  room: ChatTransport | null;
  layout: RoomLayout | null;
  playersRef: MutableRefObject<Map<string, { x: number; z: number; rotation: number }>>;
  sessionId: string | null;
  paused: boolean;
  heldKeys: Set<string>;
};
export function useActivities({ room, layout, playersRef, sessionId, paused, heldKeys }: Inputs) {
  const say = useWords();
  const flags = useActivityFlags(room),
    statesRef = useRef<ActivitySnapshot[]>([]),
    clockOffsetMs = useRef(0);
  const [states, setStates] = useState<ActivitySnapshot[]>([]),
    [nearbyId, setNearbyId] = useState<string | null>(null),
    [error, setError] = useState<string | null>(null);
  const active = states.find((state) => state.players.some((player) => player.sessionId === sessionId));
  const nearby = layout?.props.find((prop) => prop.id === nearbyId) ?? null;
  const current = active ?? states.find((state) => state.propId === nearbyId);
  const prop = layout?.props.find((prop) => prop.id === (active?.propId ?? nearbyId)) ?? null;
  const feature = prop ? activityFeature(prop.asset) : undefined;
  const disabled = feature ? !flags[feature] : false;
  const kartInput = useKartInput(room, active, paused || disabled, heldKeys);
  const interactionRef = useRef<{ propId: string; square: string | null; promotion: "q" | "r" | "b" | "n" }>({
    propId: "",
    square: null,
    promotion: "q",
  });
  const chessPropId = active?.kind === "chess" ? active.propId : "";
  if (interactionRef.current.propId !== chessPropId)
    interactionRef.current = { propId: chessPropId, square: null, promotion: "q" };
  const golfAimRef = useRef<{ propId: string; yawRad: number; power: number } | null>(null);
  const golfBall = sessionId && active?.golf?.balls[sessionId] || undefined;
  const canPutt = () => {
    const player = sessionId && playersRef.current.get(sessionId);
    return !!(!paused && !disabled && player && prop && golfBall && golfCanPutt(golfBall, activityLocalPosition(player, prop)));
  };
  const chargingRef = useRef<number | null>(null);
  const courtPlayer = sessionId && playersRef.current.get(sessionId);
  const side = active?.players.find(player => player.sessionId === sessionId)?.team;
  const atTableEnd = () => {
    const player = sessionId && playersRef.current.get(sessionId);
    return !!(prop && player && side && pingpongAtEnd({ ...activityLocalPosition(player, prop), team: side }));
  };
  const receiver = (active?.tennis || active?.badminton || active?.pingpong) && prop && courtPlayer && side
    ? { ...activityLocalPosition(courtPlayer, prop), team: side } : null;
  const canHit = !!(receiver && (
    (active?.tennis && tennisInReach(active.tennis, receiver)) ||
    (active?.pingpong && pingpongInReach(active.pingpong, receiver)) ||
    (active?.badminton && badmintonInReach(active.badminton, receiver))
  ));
  const ownsBall = !!sessionId && (active?.football ?? active?.basketball)?.ball.ownerSessionId === sessionId;
  useEffect(() => {
    if (!ownsBall) chargingRef.current = null;
  }, [ownsBall, room, active?.propId]);
  const commandRef = useRef<((command: ActivityCommand) => void) | null>(null);
  commandRef.current = (command) => {
    if (command.action === "cancel-charge" || (!paused && !disabled)) {
      setError(null);
      room?.send("activity-command", command);
    }
  };
  const focusWorld = () => {
    document.querySelectorAll<HTMLCanvasElement>(".world-canvas canvas").forEach((canvas) => {
      if (canvas.getClientRects().length) canvas.focus({ preventScroll: true });
    });
  };
  const command = (action: ActivityCommand["action"], fields: Partial<ActivityCommand> = {}) => {
    if (prop) commandRef.current?.({ propId: prop.id, action, ...fields });
    focusWorld();
  };
  const leave = () => {
    if (active?.kind !== "chess" || active.phase !== "playing" || window.confirm(say("game.resignQuestion")))
      command("leave");
  };
  const interact = () => {
    if (active?.kind === "football") {
      const ownerId = active.football?.ball.ownerSessionId;
      const owner = active.players.find(player => player.sessionId === ownerId);
      if (!ownerId || owner?.team !== side) command(ownerId ? "steal" : "pickup");
      return;
    }
    if (active && active.kind !== "basketball") {
      leave();
      return;
    }
    command(
      active
        ? current?.basketball?.ball.ownerSessionId && current.basketball.ball.ownerSessionId !== sessionId
          ? "steal"
          : "pickup"
        : "join",
    );
  };
  const charge = () => {
    if (ownsBall && chargingRef.current === null) {
      chargingRef.current = performance.now();
      command("charge");
    }
  };
  const aim = () => {
    const player = playersRef.current.get(sessionId ?? "");
    return player && prop
      ? basketballAim(player, prop, active?.players.find((player) => player.sessionId === sessionId)?.team)
      : { yawRad: 0, elevationRad: Math.PI / 3, distanceM: 0, assisted: false };
  };
  const aimRef = useRef<{
    propId: string;
    yawRad: number;
    elevationRad: number;
    assisted: boolean;
    targetChargeFraction?: number;
  } | null>(null);
  aimRef.current = active?.kind === "basketball" && prop ? { propId: prop.id, ...aim() } : null;
  const cancelCharge = () => {
    chargingRef.current = null;
    command("cancel-charge");
  };
  useEffect(() => {
    if ((paused || disabled) && active?.kind === "basketball") {
      chargingRef.current = null;
      room?.send("activity-command", { propId: active.propId, action: "cancel-charge" });
    }
  }, [paused, disabled, room, active?.propId]);
  const release = () => {
    if (chargingRef.current === null || !ownsBall) return;
    chargingRef.current = null;
    if (active?.kind !== "basketball" || !prop) return;
    const player = playersRef.current.get(sessionId ?? "");
    if (player) command("release", { yawRad: aim().yawRad, elevationRad: Math.PI / 3 });
  };
  useEffect(() => {
    setStates([]);
    statesRef.current = [];
    setError(null);
    if (!room) return;
    const off = room.onMessage("activity-state", (state: ActivityState) => {
      statesRef.current = state.activities;
      setStates(state.activities);
      clockOffsetMs.current = state.serverTimeMs - Date.now();
    });
    const fail = room.onMessage("activity-error", (value: { message: string }) => setError(value.message));
    return () => {
      off();
      fail();
    };
  }, [room]);
  useEffect(() => {
    const update = () =>
      setNearbyId(
        !paused && layout ? (nearestActivity(layout.props, playersRef.current.get(sessionId ?? ""))?.id ?? null) : null,
      );
    update();
    const timer = setInterval(update, NEARBY_POLL_MS);
    return () => clearInterval(timer);
  }, [layout, sessionId, paused, playersRef]);
  useEffect(() => {
    const allowed = (event: KeyboardEvent) => !paused && !disabled && activityWorldFocused(event);
    const down = (event: KeyboardEvent) => {
      const focused = allowed(event);
      if (focused && (active?.kind === "basketball" || isRacketSport(active?.kind)) && event.code === "Space" && event.repeat) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
      const action = activityKeyAction(event.code, active?.kind, !!nearby, focused, event.repeat, ownsBall);
      if (action === "reserve" || action === "shoot" || (action === "pass" && active?.kind === "football")) {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (action !== "reserve") command(action);
      } else if (action === "interact") {
        event.preventDefault();
        event.stopImmediatePropagation();
        interact();
      } else if (action === "charge") {
        event.preventDefault();
        event.stopImmediatePropagation();
        charge();
      } else if (action === "hit" || action === "smash") {
        event.preventDefault();
        event.stopImmediatePropagation();
        const match = active?.tennis ?? active?.badminton ?? active?.pingpong;
        if (active?.phase === "playing" && match &&
            (match.rally || (action === "hit" && match.servingTeam === active.players.find(p => p.sessionId === sessionId)?.team))) {
          command(action);
        }
      } else if (action === "pass" || action === "block") {
        event.preventDefault();
        event.stopImmediatePropagation();
        command(action);
      }
    };
    const up = (event: KeyboardEvent) => {
      if (event.code === "Space" && chargingRef.current !== null) {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (allowed(event)) release();
        else cancelCharge();
      }
    };
    const blur = () => {
      if (chargingRef.current !== null || (sessionId && current?.basketball?.chargingSessionId === sessionId)) cancelCharge();
    };
    window.addEventListener("keydown", down, true);
    window.addEventListener("keyup", up, true);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down, true);
      window.removeEventListener("keyup", up, true);
      window.removeEventListener("blur", blur);
    };
  }, [active, nearby, prop, paused, disabled, room, sessionId]);
  return {
    kartInput,
    statesRef,
    states,
    current,
    active,
    prop,
    nearby,
    sessionId,
    error,
    disabled,
    clockOffsetMs,
    interactionRef,
    commandRef,
    command,
    interact,
    leave,
    charge,
    release,
    cancelCharge,
    aim,
    aimRef,
    chargingRef,
    canHit,
    canSmash: !!(receiver && active?.tennis && tennisInReach(active.tennis, receiver, true)),
    atTableEnd,
    golfAimRef, golfBall, canPutt, paused, focusWorld,
  };
}
export type ActivitiesModel = ReturnType<typeof useActivities>;
