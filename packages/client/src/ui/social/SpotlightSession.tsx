import { createOfficeMediaSession } from "../media/officeMediaSession";
import type { SpotlightRequest } from "@gammyverse/shared";
import { useEffect, useRef, useState } from "react";
import type { Room } from "livekit-client";
import { readCameraBackgroundMode } from "../media/cameraBackground";
import { setCamera, setScreenShare } from "../media/localMediaControls";
import type { RemoteAudioOutput } from "../media/remoteAudioOutput";
import { createVoiceRoom } from "../media/voiceRoomSdk";
import { bindRetryTriggers } from "../media/voicePageLifecycle";
import type { VoiceRoomSession } from "../media/voiceRoomSession";
import { voiceMediaStoppedLabel } from "../media/voiceSessionNotices";
import { VoiceTokenError } from "../media/voiceToken";
import {
  canPublishSpotlight,
  isSpotlightConsentCurrent,
  type SpotlightConsent,
  spotlightSessionKey,
} from "./socialState";
import { NO_SPOTLIGHT_MEDIA, sameSpotlightMedia, spotlightMedia } from "./spotlightMedia";
import { onAirOf, type OnAir } from "./onAir";
import type { AirLine } from "./useOnAir";
import { Button, Icon } from "../kit";
import { serverText } from "../words/serverText";
import { useWords } from "../words/useWords";
import { SpotlightStage } from "./SpotlightStage";

interface SpotlightProps {
  endpoint: string;
  officeId: string;
  sessionKey: string;
  epoch: string;
  usernames: readonly string[];
  incomingRequests: readonly SpotlightRequest[];
  outgoingRequests: readonly SpotlightRequest[];
  commandError: string | null;
  spotlighted: boolean;
  remoteAudio: RemoteAudioOutput;
  paused: boolean;
  onAcceptRequest(requestId: string): void;
  onDeclineRequest(requestId: string): void;
  onCancelRequest(requestId: string): void;
  onLeave(): void;
  /** Tells what of mine really goes out, and takes the presses on mic, camera and share. */
  line: AirLine;
}
const NOTHING_YET: OnAir = { mic: false, camera: false, share: false, cameraTrack: null, screenTrack: null };
const SPOTLIGHT_TOKEN_ERROR_LABEL = "Could not authorize spotlight.";
export function SpotlightSession({
  endpoint,
  officeId,
  sessionKey,
  epoch,
  usernames,
  incomingRequests,
  outgoingRequests,
  commandError,
  spotlighted,
  remoteAudio,
  paused,
  onAcceptRequest,
  onDeclineRequest,
  onCancelRequest,
  onLeave,
  line,
}: SpotlightProps) {
  const say = useWords();
  const [consent, setConsent] = useState<SpotlightConsent | null>(null);
  const consentedEpoch = isSpotlightConsentCurrent(
    consent,
    officeId,
    sessionKey,
  )
    ? (consent?.epoch ?? null)
    : null;
  const consented = canPublishSpotlight(consentedEpoch, epoch, spotlighted);
  const teardownRef = useRef<Promise<void>>(Promise.resolve());
  const [connected, setConnected] = useState(false);
  const [sharing, setSharing] = useState<OnAir | null>(null);
  const [media, setMedia] = useState(NO_SPOTLIGHT_MEDIA);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const sessionRef = useRef<VoiceRoomSession<Room> | null>(null);
  useEffect(() => {
    if (!spotlighted) setConsent(null);
  }, [spotlighted]);
  const connectKey = spotlightSessionKey(epoch, usernames, paused);
  useEffect(() => {
    const showMedia = (room: Room | null) => {
      const next = room ? spotlightMedia(room) : NO_SPOTLIGHT_MEDIA;
      setMedia(current => sameSpotlightMedia(current, next) ? current : next);
    };
    const session = createOfficeMediaSession<Room>(
      {
        // Consent is the wish to be heard: the session turns the microphone on once, and says so when that fails.
        initialMuted: !consented,
        subscribeToVideo: true,
        previousTeardown: teardownRef.current,
        createRoom: createVoiceRoom,
        fetchToken: async (_target, signal) => {
          const response = await fetch(`${endpoint}/media/spotlight-token`, {
            method: "POST",
            credentials: "include",
            signal,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ officeId, publish: consented }),
          });
          if (!response.ok)
            throw new VoiceTokenError(
              SPOTLIGHT_TOKEN_ERROR_LABEL,
              response.status,
            );
          return (await response.json()) as { url: string; token: string };
        },
      },
      {
        stateChanged: (state) => {
          setError(state.error ? serverText(state.error.message) : null);
          setConnected(state.connected);
        },
        roomChanged: (room) => { if (!room) { showMedia(null); setSharing(null); } },
        // A muted speaker is heard through the conversation again, so mutes count as well.
        participantsChanged: (room) => { showMedia(room); remoteAudio.refreshVolumes(); },
        localTracksChanged: (room) => setSharing(onAirOf(room.localParticipant)),
        mediaStopped: (reason) => setNotice(voiceMediaStoppedLabel(reason)),
        notice: setNotice,
      },
    );
    sessionRef.current = session;
    setNotice(null);
    const releaseRetryTriggers = bindRetryTriggers(session);
    return () => {
      releaseRetryTriggers();
      sessionRef.current = null;
      teardownRef.current = session.dispose();
    };
  }, [endpoint, officeId, sessionKey, consented, remoteAudio]);
  // A new epoch is a new room for the same audience, so the session carries camera and screen over.
  useEffect(() => {
    sessionRef.current?.setTarget(connectKey === null ? null : { kind: "spotlight", id: connectKey, officeId, sessionKey });
  }, [endpoint, officeId, sessionKey, consented, connectKey]);
  const speaks = spotlighted && consented && connected;
  useEffect(() => { line.tell(speaks ? sharing ?? NOTHING_YET : null); }, [line, speaks, sharing]);
  useEffect(() => () => line.tell(null), [line]);
  useEffect(() => {
    if (!speaks) return;
    const control = (source: "camera" | "screen_share", action: (room: Room, signal: AbortSignal) => Promise<string | null | void>) => void sessionRef.current?.control(async (room, signal) => { const message = await action(room, signal); if (message) setNotice(message); }, source);
    line.bind((source, on) => {
      setNotice(null);
      if (source === "mic") void sessionRef.current?.setMuted(!on);
      else if (source === "camera") control("camera", (room, signal) => setCamera(room, on, readCameraBackgroundMode(), signal));
      else control("screen_share", (room, signal) => setScreenShare(room, on, signal));
    });
    return () => line.bind(null);
  }, [line, speaks]);
  const asked = outgoingRequests.filter((request) => request.fromUsername !== request.targetUsername), others = usernames.length > (spotlighted ? 1 : 0);
  // While only I speak, the bar and the card of the next step say it all: the one mic button, and the one button to stop.
  if (!others && !(spotlighted && !speaks) && incomingRequests.length === 0 && asked.length === 0 && !commandError && !error && !notice) return null;

  return <section className="gather-spotlight" aria-label={say("air.name")}>
    {usernames.length > 0 && <header className="spotlight-header"><Icon name="sound" /><strong>{say("air.live")}<small>{usernames.join(", ")}</small></strong></header>}
    {spotlighted && !consented && <div className="spotlight-invitation">
      <p>{say("air.invited")}</p>
      <Button wide kind="main" icon="mic" word={say("air.start")} onPress={() => setConsent({ epoch, officeId, sessionKey })} />
      <Button wide kind="danger" icon="leave" word={say("air.stop")} onPress={onLeave} />
    </div>}
    {spotlighted && consented && !connected && <><p role="status">{say("air.connecting")}</p><Button wide kind="danger" icon="leave" word={say("air.stop")} onPress={onLeave} /></>}
    {incomingRequests.map((request) => <article className="spotlight-request" key={request.id}>
      <strong>{request.fromUsername === request.targetUsername ? say("air.name") : say("air.asked", { name: request.fromUsername })}</strong><p>{say("air.askedHelp")}</p>
      <div className="spotlight-answers"><Button kind="main" icon="tick" word={say("air.accept")} onPress={() => onAcceptRequest(request.id)} /><Button word={say("air.decline")} onPress={() => onDeclineRequest(request.id)} /></div>
    </article>)}
    {asked.map((request) => <article className="spotlight-request" key={request.id}><strong>{say("air.sent", { name: request.targetUsername })}</strong><Button icon="close" word={say("air.takeBack")} onPress={() => onCancelRequest(request.id)} /></article>)}
    {commandError && <p className="k-problem" role="alert"><Icon name="warn" />{commandError}</p>}
    {usernames.length > 0 && !spotlighted && <p>{say("air.listeners")}</p>}
    {error && <p className="k-problem" role="alert"><Icon name="warn" />{error}</p>}
    {notice && <p role="status">{notice}</p>}
    <SpotlightStage media={media} output={remoteAudio} />
  </section>;
}
