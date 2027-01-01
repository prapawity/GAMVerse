import { activityWorldFocused } from "./activityInput";
import { useEffect, useRef, useState } from "react";
import { GOLF_CUP, golfMoving, golfSuggestedPower } from "@gammyverse/shared";
import type { ActivitiesModel } from "./useActivities";
import { puttDirection, puttMeter } from "./golfAim";

const FRAME_MS = 32;
const HOLD_REPEAT_MS = 90;
const INITIAL_DELAY_MS = 320;

export function usePutter(model: ActivitiesModel) {
  const { golfBall: ball, golfAimRef, active, paused } = model;
  const steps = useRef(0), start = useRef<number | null>(null);
  const hold = useRef<{ direction: number; nextMs: number } | null>(null);
  const [now, setNow] = useState(() => performance.now());
  const id = active?.propId;
  const moving = !!ball && golfMoving(ball);
  const ready = model.canPutt();
  const distance = ball ? Math.hypot(GOLF_CUP.x - ball.position.x, GOLF_CUP.z - ball.position.z) : 0;
  const target = golfSuggestedPower(distance);
  const meter = puttMeter(start.current === null ? 0 : now - start.current, target);
  const yawRad = ball ? puttDirection(ball.position, GOLF_CUP, steps.current) : 0;
  const cancel = () => { start.current = null; hold.current = null; };
  const begin = () => {
    if (!model.canPutt() || start.current !== null) return;
    hold.current = null;
    start.current = performance.now();
    setNow(start.current);
  };
  const release = () => {
    const began = start.current;
    cancel();
    if (began === null || !ball || !model.canPutt()) return;
    const power = puttMeter(performance.now() - began, target).release;
    model.command("putt", { yawRad: puttDirection(ball.position, GOLF_CUP, steps.current), power });
    steps.current = 0;
  };
  const turn = (direction: number) => {
    if (!ready || start.current !== null) return;
    steps.current += direction;
    hold.current = { direction, nextMs: performance.now() + INITIAL_DELAY_MS };
    setNow(performance.now());
  };
  const stopTurn = () => { hold.current = null; };
  useEffect(() => {
    if (!ready || paused) cancel();
    golfAimRef.current = id && ready ? { propId: id, yawRad, power: start.current === null ? 0 : meter.power } : null;
  }, [ready, paused, id, yawRad, meter.power, golfAimRef, now]);
  useEffect(() => {
    steps.current = 0;
    const timer = window.setInterval(() => {
      const time = performance.now();
      if (hold.current && time >= hold.current.nextMs) {
        steps.current += hold.current.direction;
        hold.current.nextMs = time + HOLD_REPEAT_MS;
      }
      setNow(time);
    }, FRAME_MS);
    window.addEventListener("blur", cancel);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("blur", cancel);
      golfAimRef.current = null;
      cancel();
    };
  }, [id, golfAimRef]);
  useEffect(() => {
    if (paused) return;
    const down = (e: KeyboardEvent) => {
      if (!activityWorldFocused(e) || !["Space", "KeyJ", "KeyL", "Escape"].includes(e.code)) return;
      if (e.code === "Escape" && start.current === null) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat) return;
      if (e.code === "Escape") cancel();
      else if (e.code === "Space") begin();
      else turn(e.code === "KeyJ" ? -1 : 1);
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === "KeyJ" || e.code === "KeyL") stopTurn();
      if (e.code !== "Space" || start.current === null || e.target instanceof HTMLButtonElement) return;
      e.preventDefault();
      if (activityWorldFocused(e)) release();
      else cancel();
    };
    window.addEventListener("keydown", down, true);
    window.addEventListener("keyup", up, true);
    return () => {
      window.removeEventListener("keydown", down, true);
      window.removeEventListener("keyup", up, true);
    };
  }, [model, paused, ready, target]);
  return { ready, moving, meter, charging: start.current !== null, begin, release, turn, cancel, stopTurn };
}
