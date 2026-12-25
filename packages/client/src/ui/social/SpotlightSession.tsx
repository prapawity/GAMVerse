import { createOfficeMediaSession } from "../media/officeMediaSession";
import type { SpotlightRequest } from "@gammyverse/shared";
import { useEffect, useRef, useState } from "react";
import type { Room } from "livekit-client";
import { readCameraBackgroundMode } from "../media/cameraBackground";
import { setCamera, setScreenShare } from "../media/localMediaControls";
import type { RemoteAudioOutput } from "../media/remoteAudioOutput";
import { createVoiceRoom } from "../media/voiceRoomSdk";
import { bindRetryTriggers } from "../media/voicePageLifecycle";
import { voiceMediaStoppedLabel, VoiceRoomSession } from "../media/voiceRoomSession";
import { VoiceTokenError } from "../media/voiceToken";
import {
  canPublishSpotlight,
  isSpotlightConsentCurrent,
  type SpotlightConsent,
  spotlightSessionKey,
} from "./socialState";
import { NO_SPOTLIGHT_MEDIA, NOTHING_SHARED, sameSpotlightMedia, spotlightMedia, spotlightSharing, spotlightSharingLabel, type SpotlightSharing } from "./spotlightMedia";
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
  /** Whether my own sound and picture really go to the whole office now. */
  onAir(sound: boolean, picture: boolean): void;
}
const canShareScreen = typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getDisplayMedia);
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
  onAir,
}: SpotlightProps) {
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
  const [sharing, setSharing] = useState<SpotlightSharing>(NOTHING_SHARED);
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
          setError(state.error?.message ?? null);
          setConnected(state.connected);
        },
        roomChanged: (room) => { if (!room) { showMedia(null); setSharing(NOTHING_SHARED); } },
        // A muted speaker is heard through the conversation again, so mutes count as well.
        participantsChanged: (room) => { showMedia(room); remoteAudio.refreshVolumes(); },
        localTracksChanged: (room) => setSharing(spotlightSharing(room)),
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
  const live = spotlighted && consented && connected, heard = live && sharing.microphone, seen = live && (sharing.camera || sharing.screen), tellRef = useRef(onAir);
  tellRef.current = onAir;
  useEffect(() => { tellRef.current(heard, seen); return () => tellRef.current(false, false); }, [heard, seen]);
  const share = (source: "camera" | "screen_share", action: (room: Room) => Promise<string | null | void>) => {
    setNotice(null);
    void sessionRef.current?.control(async room => {
      const message = await action(room);
      if (message) setNotice(message);
    }, source);
  };
  if (usernames.length === 0 && incomingRequests.length === 0 && outgoingRequests.length === 0 && !commandError) return null;

  return (
    <section className="gather-spotlight" aria-label="Spotlight">
      {usernames.length > 0 && <header className="spotlight-header">
        <span className="spotlight-live-indicator" aria-hidden="true" />
        <div><strong>Spotlight is live</strong><small>{usernames.join(", ")}</small></div>
      </header>}
      {spotlighted && !consented && (
        <div className="spotlight-invitation">
          <p>You’ve been invited to speak to everyone in this office. Your microphone stays off until you choose to share.</p>
          <button className="spotlight-primary-action" type="button" onClick={() => setConsent({ epoch, officeId, sessionKey })}>Share microphone</button>
          <button type="button" className="spotlight-stop-action" onClick={onLeave}>Leave spotlight</button>
        </div>
      )}
      {spotlighted && consented && (
        <div className="spotlight-publisher-controls">
          <p className="spotlight-sharing-status" role="status">{connected ? spotlightSharingLabel(sharing) : "Connecting…"}</p>
          <button type="button" className="spotlight-secondary-action" disabled={!connected} onClick={() => { setNotice(null); void sessionRef.current?.setMuted(sharing.microphone); }}>{sharing.microphone ? "Turn microphone off" : "Turn microphone on"}</button>
          <button type="button" className="spotlight-secondary-action" disabled={!connected} onClick={() => share("camera", room => setCamera(room, !sharing.camera, readCameraBackgroundMode()))}>{sharing.camera ? "Turn camera off" : "Share camera"}</button>
          {canShareScreen && <button type="button" className="spotlight-secondary-action" disabled={!connected} onClick={() => share("screen_share", room => setScreenShare(room, !sharing.screen))}>{sharing.screen ? "Stop sharing screen" : "Share screen"}</button>}
          <button type="button" className="spotlight-stop-action" onClick={onLeave}>Leave spotlight</button>
        </div>
      )}
      {incomingRequests.map(request => <article className="spotlight-request" key={request.id} aria-label="Spotlight request">
        <strong>{request.fromUsername} invited you to Spotlight</strong>
        <p>Your microphone stays off until you choose to share.</p>
        <div><button type="button" className="spotlight-primary-action" onClick={() => onAcceptRequest(request.id)}>Accept</button>
          <button type="button" className="spotlight-secondary-action" onClick={() => onDeclineRequest(request.id)}>Decline</button></div>
      </article>)}
      {outgoingRequests.map(request => <article className="spotlight-request" key={request.id} aria-label="Pending spotlight request">
        <strong>Spotlight request sent to {request.targetUsername}</strong>
        <button type="button" className="spotlight-stop-action" onClick={() => onCancelRequest(request.id)}>Cancel request</button>
      </article>)}
      {commandError && <p className="spotlight-error" role="alert">{commandError}</p>}
      {usernames.length > 0 && !spotlighted && <p className="spotlight-listener-note">Spotlight audio is shared with everyone in the office.</p>}
      {error && <p className="spotlight-error" role="alert">{error}</p>}
      {notice && <p className="spotlight-listener-note" role="status">{notice}</p>}
      <SpotlightStage media={media} output={remoteAudio} />
    </section>
  );
}
