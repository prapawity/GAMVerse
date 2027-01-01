import { isRacketSport } from "./activityInput";
import { useEffect, useRef, useState } from "react";
import { activityKind, BASKETBALL_BLOCK_COOLDOWN_MS, FOOTBALL_TEAM_SIZE } from "@gammyverse/shared";
import { useWords } from "../words/useWords";
import { serverText } from "../words/serverText";
import { canChoosePromotion } from "./activityInput";
import { Button } from "../kit";
import { RacketScore, RacketControls } from "./RacketControls";
import { IconButton } from "../kit/IconButton";
import type { ActivitiesModel } from "./useActivities";
import { FootballControls, FootballScore } from "./FootballControls";
import { GolfControls, GolfScore } from "./GolfControls";
import { KartControls, KartScore, kartClosed } from "./KartControls";
import { ShotTiming } from "./ShotTiming";
import "./activities.css";
const CLOCK_POLL_MS = 100;
export function ActivityOverlay({ model, firstPerson, showView }: {
  model: ActivitiesModel;
  firstPerson?: boolean;
  showView?: (view: "eyes" | "3d") => void;
}) {
  const cameraButton = useRef<HTMLButtonElement>(null);
  const say = useWords(),
    [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!model.active) return;
    const timer = setInterval(() => setNow(Date.now() + model.clockOffsetMs.current), CLOCK_POLL_MS);
    return () => clearInterval(timer);
  }, [model.active?.propId, model.clockOffsetMs]);
  if (!model.prop) return null;
  const game = model.current,
    kind = activityKind(model.prop.asset),
    racketSport = isRacketSport(kind),
    pitchFull = kind === "football" && game?.players.length === 2 * FOOTBALL_TEAM_SIZE,
    joined = !!model.active,
    host = game?.players[0]?.sessionId === model.sessionId;
  const title =
    kind === "kart" ? say("game.kart") :
    kind === "football" ? say("game.football") :
    kind === "golf" ? say("game.golf") :
    kind === "pingpong" ? say("game.pingpong") :
    kind === "tennis" ? say("game.tennis") :
    kind === "badminton" ? say("game.badminton") :
    kind === "race" ? say("game.runningRace") : kind === "chess" ? say("game.3dChess") : say("game.basketball");
  const countdown = game ? Math.max(0, Math.ceil((game.startedAtMs - now) / 1000)) : 0;
  const ball = game?.basketball?.ball,
    owner = game?.players.find((player) => player.sessionId === ball?.ownerSessionId);
  const ownBall = ball?.ownerSessionId === model.sessionId;
  const lastAction = model.sessionId ? game?.basketball?.actions?.[model.sessionId] : undefined;
  const blockWaitMs = lastAction?.kind === "block"
    ? Math.max(0, lastAction.startedAtMs + BASKETBALL_BLOCK_COOLDOWN_MS - now)
    : 0;
  const ownTeam = game?.players.find((player) => player.sessionId === model.sessionId)?.team;
  const aim = model.aimRef.current;
  const winnerTeam = game?.basketball?.winnerTeam;
  const promotion =
    kind === "chess" &&
    joined &&
    canChoosePromotion(game?.fen, game?.legalMoves ?? [], model.interactionRef.current.square);
  const action = owner && !ownBall ? say("game.steal") : say("game.pickup");
  return (
    <div className={kind === "golf" || (firstPerson && (kind === "tennis" || kind === "pingpong" || kind === "football")) ? "activity-table-eyes" : "activity-overlay"}>
      <div className="activity-score" role="status" aria-live={kind === "kart" && game?.phase === "playing" ? "off" : "polite"}>
        <strong>{title}</strong>
        {kind === "basketball" && ownTeam && (
          <span>
            {say("game.yourTeam")} {say(ownTeam === "blue" ? "game.blue" : "game.orange")}
          </span>
        )}
        {winnerTeam && (
          <strong>
            {say(winnerTeam === "blue" ? "game.blue" : "game.orange")} {say("game.wins")}
          </strong>
        )}
        {model.disabled ? (
          <span>{say("game.thisActivityHasBeenTurnedOffByAMaintainer")}</span>
        ) : (
          <>
            {kind === "kart" && <KartScore model={model} now={now} />}
            {kind === "football" && <FootballScore model={model} />}
            {pitchFull && !joined && <span>{say("game.courtFull")}</span>}
            {kind === "golf" && <GolfScore model={model} />}
            {racketSport && <RacketScore model={model} />}
            {kind === "basketball" && game?.basketball && (
              <span>
                {say("game.blue")} {game.basketball.scores.blue} — {game.basketball.scores.orange} {say("game.orange")}
                {owner ? " · " + owner.name : ""}
              </span>
            )}
            {kind === "chess" && (
              <span>
                {game?.players
                  .map((player, index) => say(index === 0 ? "game.white" : "game.black") + " " + player.name)
                  .join(" · ")}{" "}
                ·{" "}
                {game?.phase === "playing"
                  ? say(game.fen?.split(" ")[1] === "w" ? "game.whiteTurn" : "game.blackTurn")
                  : say("game.waiting")}
              </span>
            )}
            {kind === "race" && (
              <span>
                {countdown
                  ? countdown
                  : game?.phase === "playing"
                    ? Math.max(0, (now - game.startedAtMs) / 1000).toFixed(1) + " s"
                    : game?.players
                        .map(
                          (player) =>
                            player.name +
                            (player.finishedMs !== undefined ? " " + (player.finishedMs / 1000).toFixed(2) + " s" : ""),
                        )
                        .join(" · ")}
              </span>
            )}
            {game?.message && !winnerTeam && <span>{serverText(game.message)}</span>}
          </>
        )}
        {model.error && <span role="alert">{serverText(model.error)}</span>}
        {promotion && (
          <label className="activity-promotion">
            {say("game.promotion")}
            <select
              value={model.interactionRef.current.promotion}
              onChange={(event) => {
                model.interactionRef.current.promotion = event.target.value as "q" | "r" | "b" | "n";
              }}
            >
              {[
                ["q", say("game.queen")],
                ["r", say("game.rook")],
                ["b", say("game.bishop")],
                ["n", say("game.knight")],
              ].map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        )}
        {joined && host && kind === "chess" && game?.phase === "finished" && (
          <Button icon="play" word={say("game.playAgain")} onPress={() => model.command("reset")} />
        )}
        {joined && showView && (kind === "kart" || kind === "basketball" || kind === "football" || kind === "golf" || racketSport) && (
          <Button buttonRef={cameraButton} icon="eye" word={firstPerson ? "TPP · V" : "FPP · V"}
            label={firstPerson ? "TPP · V — " + say("game.courtView") : "FPP · V — " + say("menu.throughMyEyes")}
            onPress={() => {
              // Return Space to the current sport after clicking the camera control.
              cameraButton.current?.blur();
              showView(firstPerson ? "3d" : "eyes");
            }} />
        )}
        {joined && kind !== "race" && <IconButton icon="leave" word={say("game.leaveGame")} onPress={model.leave} />}
      </div>
      {!model.disabled && (
        <div className={`activity-controls activity-controls-${racketSport ? "racket" : kind}`}>
          {!joined && !pitchFull && !kartClosed(game) && !(racketSport && game?.players.length === 2) &&
            <Button icon="play" kind="main" word={say("game.joinGame") + " · E"} onPress={model.interact} />}
          {joined && kind === "kart" && <KartControls model={model} />}
          {joined && kind === "football" && <FootballControls model={model} now={now} />}
          {joined && kind === "golf" && <GolfControls model={model} />}
          {joined && racketSport && <RacketControls model={model} now={now} />}
          {joined && kind === "basketball" && (
            <>
              {!ownBall && game?.phase === "playing" && (
                <>
                  <Button
                    kind="main"
                    icon={blockWaitMs ? "clock" : "hand"}
                    stopped={blockWaitMs > 0}
                    word={say("game.block") + " · " + (blockWaitMs ? (blockWaitMs / 1000).toFixed(1) : "Space")}
                    onPress={() => model.command("block")}
                  />
                  {(!owner || owner.team !== ownTeam) && <Button icon="hand" word={action + " · E"} onPress={model.interact} />}
                </>
              )}
              {ownBall && (
                <>
                  <button
                    className="k-btn is-main activity-shot"
                    onPointerDown={(event) => {
                      event.preventDefault();
                      event.currentTarget.setPointerCapture(event.pointerId);
                      model.charge();
                    }}
                    onPointerUp={model.release}
                    onPointerCancel={model.cancelCharge}
                    onKeyDown={(event) => {
                      if (!event.repeat && (event.key === " " || event.key === "Enter")) {
                        event.preventDefault();
                        model.charge();
                      }
                    }}
                    onKeyUp={(event) => {
                      if (event.key === " " || event.key === "Enter") {
                        event.preventDefault();
                        model.release();
                      }
                    }}
                  >
                    <ShotTiming target={aim?.targetChargeFraction} start={model.chargingRef} />
                  </button>
                  <Button icon="share" word={say("game.pass") + " · F"} onPress={() => model.command("pass")} />
                </>
              )}
            </>
          )}
          {joined && host && kind === "race" && game?.phase === "waiting" && (
            <Button icon="play" kind="main" word={say("game.start")} onPress={() => model.command("start")} />
          )}
          {joined && host && kind !== "golf" && kind !== "chess" && game?.phase === "finished" && (kind !== "kart" || game.players.length >= 2) && (!racketSport || game.players.length === 2) && (
            <Button icon="play" word={say("game.playAgain")} onPress={() => model.command("reset")} />
          )}
          {joined && kind === "race" && <Button icon="leave" word={say("game.leaveGame")} onPress={model.leave} />}
        </div>
      )}
    </div>
  );
}
