import type { ChatTransport } from "./chatTypes";
import { PropInteractionModal } from "./PropInteractionPanel";
import { SocialControls } from "./SocialControls";
import type { RemoteAudioOutput } from "../media/remoteAudioOutput";
import { SpotlightSession } from "./SpotlightSession";
import type { useOfficeSocial } from "./useOfficeSocial";
import type { AirLine } from "./useOnAir";

type Social = ReturnType<typeof useOfficeSocial>;
interface OfficeSpeechProps {
  social: Social;
  room: ChatTransport | null;
  endpoint: string;
  officeId: string;
  username: string;
  sessionKey: string | null;
  line: AirLine;
  remoteAudio: RemoteAudioOutput;
  /** The office connection is lost for a moment; the spotlight goes on. */
  voiceHeld: boolean;
}

/** Speaking to everybody. The frame gives it a place of its own, clear of the faces. */
export function OfficeSpeech({ social, room, endpoint, officeId, username, sessionKey, line, remoteAudio, voiceHeld }: OfficeSpeechProps) {
  const send = (payload: object) => room?.send("spotlight", payload);
  return sessionKey ? <SpotlightSession endpoint={endpoint} officeId={officeId} sessionKey={sessionKey} epoch={social.spotlight.epoch} usernames={social.spotlight.usernames}
    incomingRequests={social.spotlightRequests.incoming} outgoingRequests={social.spotlightRequests.outgoing} commandError={social.spotlightCommandError}
    spotlighted={social.spotlight.usernames.includes(username)} remoteAudio={remoteAudio} paused={!room && !voiceHeld} line={line}
    onAcceptRequest={(requestId) => send({ action: "respond", requestId, accept: true })} onDeclineRequest={(requestId) => send({ action: "respond", requestId, accept: false })}
    onCancelRequest={(requestId) => send({ action: "cancel", requestId })} onLeave={() => send({ action: "stop", targetUsername: username })} /> : null;
}

/** What stands on a thing of the map: the hint beside it, and its note or page. */
export function OfficeSocialOverlay({ social }: { social: Social }) {
  return <><SocialControls nearestTitle={social.nearestTitle} />{social.interaction && <PropInteractionModal interaction={social.interaction} onClose={social.closeInteraction} />}</>;
}
