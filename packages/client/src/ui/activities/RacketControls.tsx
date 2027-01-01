import { pingpongBouncedFor } from "@gammyverse/shared";
import { Button } from "../kit";
import { useWords } from "../words/useWords";
import type { ActivitiesModel } from "./useActivities";

export function RacketScore({ model }: { model: ActivitiesModel }) {
  const say = useWords();
  const game = model.current;
  const match = game?.tennis ?? game?.badminton ?? game?.pingpong;
  const side = game?.players.find(p => p.sessionId === model.sessionId)?.team;
  const name = (team: "blue" | "orange") => game?.players.find(p => p.team === team)?.name
    ?? say(team === "blue" ? "game.blueSide" : "game.orangeSide");
  return <>
    {side && <span>{say(side === "blue" ? "game.blueSide" : "game.orangeSide")}</span>}
    {match && game?.phase !== "waiting" && (
      <span>{name("blue")} {match.scores.blue} — {match.scores.orange} {name("orange")}</span>
    )}
    {match?.winnerTeam ? <strong>{name(match.winnerTeam)} {say("game.wins")}</strong> :
      !side && game?.players.length === 2 ? <span>{say("game.courtFull")}</span> :
      game?.players.length === 1 ? <span>{say("game.waiting")}</span> :
      match && !match.rally ? <span>{name(match.servingTeam)} {say("game.serves")}</span> : null}
    {!match?.winnerTeam && <span>{say("game.singlesTarget")}</span>}
  </>;
}

export function RacketControls({ model, now }: { model: ActivitiesModel; now: number }) {
  const say = useWords();
  const game = model.active;
  const match = game?.tennis ?? game?.badminton ?? game?.pingpong;
  const side = game?.players.find(p => p.sessionId === model.sessionId)?.team;
  if (!match || game?.phase !== "playing") return null;
  if (game.pingpong && !model.atTableEnd()) {
    return <span className="activity-receive">{say(side === "blue" ? "game.blueEnd" : "game.orangeEnd")}</span>;
  }
  if (!match.rally && match.servingTeam !== side) return null;
  const waiting = !match.rally && now < match.serveReadyAtMs;
  const hint = match.lastHitTeam === side ? "game.ready" : game.tennis?.bounceCount ? "game.lastBounce" : !game.pingpong ? "game.landing"
    : side && pingpongBouncedFor(game.pingpong, side) ? "game.moveToBall" : "game.waitBounce";
  const stroke = !match.rally ? "game.serve" : model.canHit ? "game.hitNow"
    : game.pingpong || game.tennis ? "game.returnBall" : "game.hit";
  return <>
    {match.rally && !model.canHit && <span className="activity-receive">{say(hint)}</span>}
    <Button icon="hand" kind="main" stopped={waiting}
      word={say(stroke) + " · " + (waiting ? Math.ceil((match.serveReadyAtMs - now) / 1000) : "Space")}
      onPress={() => model.command("hit")} />
    {match.rally && <Button icon="hand" word={say(model.canSmash ? "game.smashNow" : "game.smash") + " · F"} onPress={() => model.command("smash")} />}
  </>;
}
