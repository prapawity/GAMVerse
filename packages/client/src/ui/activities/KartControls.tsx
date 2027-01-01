import { KART_DRIFT_CHARGE_MS, KART_LAPS_COUNT, KART_MAX_PLAYERS, kartStandings, type ActivitySnapshot } from "@gammyverse/shared";
import { Button } from "../kit";
import { useWords } from "../words/useWords";
import type { ActivitiesModel } from "./useActivities";
import "./kart.css";

const GO_LABEL_MS = 1000;
export const kartClosed = (game?: ActivitySnapshot) =>
  game?.kind === "kart" && (game.phase !== "waiting" || game.players.length >= KART_MAX_PLAYERS);

export function KartScore({ model, now }: { model: ActivitiesModel; now: number }) {
  const say = useWords();
  const { current: game, sessionId } = model;
  const count = game?.players.length ?? 0;
  if (!model.active && kartClosed(game)) return <span>{say(game?.phase === "waiting" ? "game.kartFull" : "game.kartClosed")}</span>;
  if (!game || game.phase === "waiting") return <>
    <span>{count}/{KART_MAX_PLAYERS} · {say("game.kartLap")} × {KART_LAPS_COUNT}</span>
    {model.active && (count < 2 ? <span>{say("game.kartWait")}</span> :
      game?.players[0]?.sessionId !== sessionId && <span>{say("game.kartHost")}</span>)}
  </>;
  const race = game.kart;
  if (!race || !sessionId) return null;
  const car = race.racers[sessionId];
  if (!car) return null;
  const order = kartStandings(race);
  const winner = game.players.find(p => p.sessionId === game.winnerSessionId);
  const elapsed = now - game.startedAtMs;
  return <>
    {winner && <strong>{winner.name} {say("game.wins")}</strong>}
    <span>{say("game.kartPlace")} {order.indexOf(sessionId) + 1}/{order.length}</span>
    {car.finishedMs !== undefined ? <strong>{(car.finishedMs / 1000).toFixed(2)} s</strong>
      : game.phase === "finished" ? <strong>{say("game.kartTimeout")}</strong> : <>
      <span>{say("game.kartLap")} {Math.min(car.lap + 1, KART_LAPS_COUNT)}/{KART_LAPS_COUNT}</span>
      <span className="kart-speed">{Math.round(car.speedMps * 3.6)} {say("game.kartSpeed")}</span>
      {elapsed < GO_LABEL_MS ? <strong>{elapsed < 0 ? Math.ceil(-elapsed / 1000) : say("game.kartGo")}</strong>
        : car.drifting ? <strong>{say(car.driftChargeMs >= KART_DRIFT_CHARGE_MS ? "game.kartRelease" : "game.kartDrift")}</strong>
        : car.boostUntilMs > now && <strong>{say("game.kartBoost")}</strong>}
    </>}
  </>;
}

export function KartControls({ model }: { model: ActivitiesModel }) {
  const say = useWords();
  const { active, sessionId, kartInput } = model;
  if (!active || !sessionId) return null;
  if (active.phase === "waiting" && active.players.length >= 2 && active.players[0].sessionId === sessionId)
    return <Button icon="play" kind="main" word={say("game.start")} onPress={() => model.command("start")} />;
  if (active.phase !== "playing" || active.kart?.racers[sessionId]?.finishedMs !== undefined) return null;
  const pad = (code: string, label: string, text: string, key: string) => (
    <button type="button" aria-label={label} className={code === "KeyW" ? "k-btn is-main" : "k-btn"}
      onPointerDown={e => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        kartInput.press.current(String(e.pointerId), code);
      }}
      onLostPointerCapture={e => kartInput.press.current(String(e.pointerId))}
      onPointerUp={e => kartInput.press.current(String(e.pointerId))}
      onPointerCancel={e => kartInput.press.current(String(e.pointerId))}
      onKeyDown={e => {
        if (e.key !== " " && e.key !== "Enter") return;
        e.preventDefault();
        if (!e.repeat) kartInput.press.current("button", code);
      }}
      onKeyUp={() => kartInput.press.current("button")}
      onBlur={() => kartInput.press.current("button")}>
      {text}<kbd>{key}</kbd>
    </button>
  );
  return <>
    {pad("KeyA", say("game.kartLeft"), "←", "A")}
    {pad("KeyD", say("game.kartRight"), "→", "D")}
    {pad("Space", say("game.kartDrift"), say("game.kartDrift"), "Space")}
    {pad("KeyS", say("game.kartBrake"), say("game.kartBrake"), "S")}
    {pad("KeyW", say("game.kartGas"), say("game.kartGas"), "W")}
  </>;
}
