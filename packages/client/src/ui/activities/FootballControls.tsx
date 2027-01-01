import { FOOTBALL_TARGET_GOALS } from "@gammyverse/shared";
import { Button } from "../kit";
import { useWords } from "../words/useWords";
import type { ActivitiesModel } from "./useActivities";

export function FootballScore({ model }: { model: ActivitiesModel }) {
  const say = useWords();
  const game = model.current;
  const match = game?.football;
  if (!game || !match) return null;
  const ownTeam = game.players.find(p => p.sessionId === model.sessionId)?.team;
  const owner = game.players.find(p => p.sessionId === match.ball.ownerSessionId);
  const blue = say("game.blue"), orange = say("game.orange");
  return <>
    <span>{blue} {match.scores.blue} – {match.scores.orange} {orange}</span>
    {match.winnerTeam ? <strong>{match.winnerTeam === "blue" ? blue : orange} {say("game.wins")}</strong> : <>
      {ownTeam && <strong><span className="football-team">{ownTeam === "blue" ? blue : orange} · </span>{say(ownTeam === "blue" ? "game.attackOrange" : "game.attackBlue")}</strong>}
      <span className="football-target">{say("game.firstGoals")} {FOOTBALL_TARGET_GOALS}</span>
      {owner && <span className="football-owner">⚽ {owner.name}</span>}
    </>}
  </>;
}

export function FootballControls({ model, now }: { model: ActivitiesModel; now: number }) {
  const say = useWords();
  const game = model.active;
  const match = game?.football;
  if (!match || game?.phase !== "playing") return null;
  const owner = game.players.find(p => p.sessionId === match.ball.ownerSessionId);
  const team = game.players.find(p => p.sessionId === model.sessionId)?.team;
  if (now < match.kickoffReadyAtMs) return <span className="activity-receive">
    {say("game.kickoff")} · {Math.ceil((match.kickoffReadyAtMs - now) / 1000)}
  </span>;
  if (owner && owner.sessionId === model.sessionId) return <>
    <Button kind="main" word={say("game.kick") + " · Space"} onPress={() => model.command("shoot")} />
    {game.players.some(p => p.team === team && p.sessionId !== model.sessionId) &&
      <Button word={say("game.footballPass") + " · F"} onPress={() => model.command("pass")} />}
  </>;
  if (owner && owner.team === team) return <span className="activity-receive">{say("game.findSpace")}</span>;
  return <Button kind="main" word={say(owner ? "game.tackle" : "game.takeBall") + " · E"} onPress={model.interact} />;
}
