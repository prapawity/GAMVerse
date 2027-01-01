import { GOLF_MAX_STROKES } from "@gammyverse/shared";
import { Button } from "../kit";
import { Icon } from "../kit/Icon";
import { useWords } from "../words/useWords";
import type { ActivitiesModel } from "./useActivities";
import { usePutter } from "./usePutter";
import "./golf.css";

export function GolfScore({ model }: { model: ActivitiesModel }) {
  const say = useWords();
  const game = model.current;
  if (!game?.golf) return null;
  return <span className="golf-scores">
    <span>{say("game.strokes")}</span>
    {game.players.map(player => {
      const ball = game.golf?.balls[player.sessionId];
      if (!ball) return null;
      const label = player.name + " " + ball.strokes + (ball.holed ? " ✓" : "");
      return player.sessionId === model.sessionId ? <strong key={player.sessionId}>{label}</strong> : <span key={player.sessionId}>{label}</span>;
    })}
  </span>;
}

export function GolfControls({ model }: { model: ActivitiesModel }) {
  const say = useWords();
  const club = usePutter(model);
  const ball = model.golfBall;
  if (!ball) return null;
  if (ball.holed || (!club.moving && ball.strokes >= GOLF_MAX_STROKES)) return <>
    {ball.holed && <strong className="activity-receive">{say("game.holed")} · {ball.strokes}</strong>}
    <Button icon="play" word={say("game.againGolf")} onPress={() => model.command("reset")} />
  </>;
  if (!club.ready) return <span className="activity-receive">{say(club.moving ? "game.rolling" : "game.nearGolf")}</span>;
  const { power, start, end, onTarget } = club.meter;
  const arrow = (left: boolean) => {
    const direction = left ? -1 : 1;
    return <button type="button" className="k-btn golf-turn" disabled={club.charging}
      aria-label={say(left ? "game.golfLeft" : "game.golfRight") + (left ? " · J" : " · L")}
      onPointerDown={e => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        club.turn(direction);
      }}
      onPointerUp={club.stopTurn} onPointerCancel={club.stopTurn} onLostPointerCapture={club.stopTurn}
      onClick={e => { if (e.detail === 0) { club.turn(direction); club.stopTurn(); } model.focusWorld(); }}>
      <Icon name={left ? "left" : "right"}/>{left ? "J" : "L"}
    </button>;
  };
  return <>
    {arrow(true)}
    <button type="button" className="k-btn is-main activity-shot golf-putt"
      onPointerDown={e => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        club.begin();
      }}
      onPointerUp={club.release} onPointerCancel={club.cancel} onLostPointerCapture={club.cancel}
      onKeyDown={e => {
        if (e.key === "Escape") club.cancel();
        if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!e.repeat) club.begin(); }
      }}
      onKeyUp={e => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); club.release(); } }}
      onBlur={club.cancel}>
      <span>{club.charging ? (onTarget ? say("game.release") + " " : "") + Math.round(power * 100) + "%" : say("game.putt") + " · Space"}</span>
      <span className="activity-charge" aria-hidden="true" data-cue={club.charging && onTarget ? "release" : "aim"}>
        <span style={{left:start * 100 + "%",width:(end-start) * 100 + "%"}} />
        <i style={{left:(club.charging ? power * 100 : 0) + "%"}} />
      </span>
    </button>
    {arrow(false)}
  </>;
}
