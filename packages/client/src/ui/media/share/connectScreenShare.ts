import { sessionMediaAccess, type SessionMediaAccess } from "../sessionMediaAccess";
import type { LocalTrack } from "livekit-client";
import type { Schedule } from "../voiceRetry";
import type { VoiceAudience } from "../voiceAudience";
import { captureScreen } from "./screenCapture";
import { screenStartOptions, ShareRate } from "./shareRate";
import { ScreenShare } from "./screenShare";
import { unpublishScreen } from "./unpublishScreen";
import type { ShareAction, ShareView } from "./shareView";

export interface ScreenShareLink {
  readonly share: ScreenShare;
  act(action: ShareAction): void;
  /** The office and the person it belongs to; null once the person has left. The screen never goes along to another one. */
  enter(place: string | null): void;
}

/** Joins the owner of the shared screen to the list of who receives what, to the voice room and to the browser. */
export function connectScreenShare({ audience, show, failed, capture = captureScreen, schedule, sessionAccess = sessionMediaAccess }: {
  audience: Pick<VoiceAudience, "maySeeScreen" | "refresh">;
  show(view: ShareView, picture: LocalTrack | null): void;
  failed(message: string): void;
  capture?(): Promise<readonly LocalTrack[]>;
  schedule?: Schedule;
  sessionAccess?: SessionMediaAccess;
}): ScreenShareLink {
  const rate = new ShareRate(schedule);
  const share: ScreenShare = new ScreenShare({
    capture, show, ...(schedule ? { schedule } : {}),
    publish: (room, track) => room.localParticipant.publishTrack(track, screenStartOptions(track)), unpublish: unpublishScreen,
    published: track => rate.published(track), unpublished: () => rate.stop(),
    audienceChanged: () => audience.refresh(), failed: error => failed(error.message),
  });
  let here: string | null = null;
  let releaseAccess: (() => void) | null = null;
  return {
    share,
    act(action) { if (!sessionAccess.available && action !== "stop" && action !== "close") return; if (action === "stop") share.stop(); else if (action === "show") share.showToAll(); else if (action === "close") share.dismiss(); else void share.start(); },
    enter(place) {
      if (place === here) return;
      here = place;
      releaseAccess?.();
      releaseAccess = null;
      share.stop();
      if (place !== null) releaseAccess = sessionAccess.subscribe(allowed => { if (!allowed) share.stop(); });
      // Only a link in use decides. React makes a second one in development and throws it away; that one never enters.
      if (place !== null) audience.maySeeScreen = username => share.maySee(username);
    },
  };
}
