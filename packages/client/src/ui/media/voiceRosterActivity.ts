export interface VoiceRosterActivity { microphone: boolean; camera: boolean; screenShare: boolean }

type SharedTrack = { source: unknown; mediaStream?: { getTracks(): { muted: boolean }[] } };
type SharedPublication = { source: unknown; track?: SharedTrack | null; isMuted: boolean; isUpstreamPaused?: boolean };
/** The computer has taken the device away. LiveKit tells the others only after some seconds, and `isMuted` never says it. */
const takenAway = ({ track, isUpstreamPaused }: SharedPublication): boolean => Boolean(isUpstreamPaused || track?.mediaStream?.getTracks()[0]?.muted);

/** What really goes out to the others now. */
export function readVoiceRosterActivity(participant: { name?: string; identity: string; trackPublications: Map<string, SharedPublication> }): VoiceRosterActivity {
  const activity: VoiceRosterActivity = { microphone: false, camera: false, screenShare: false };
  for (const publication of participant.trackPublications.values()) {
    if (publication.isMuted || takenAway(publication)) continue;
    const source = String(publication.source ?? publication.track?.source ?? "").toLocaleLowerCase();
    if (source.includes("microphone")) activity.microphone = true;
    else if (source.includes("screen")) activity.screenShare = true;
    else if (source.includes("camera")) activity.camera = true;
  }
  return activity;
}
