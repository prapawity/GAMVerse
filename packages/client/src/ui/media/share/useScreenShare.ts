import { useEffect, useMemo, useState } from "react";
import type { LocalTrack, LocalVideoTrack } from "livekit-client";
import type { VoiceAudience } from "../voiceAudience";
import { captureScreen } from "./screenCapture";
import { screenStartOptions, ShareRate } from "./shareRate";
import { ScreenShare, type ShareFacts } from "./screenShare";
import { unpublishScreen } from "./unpublishScreen";
import { isCapturing, NO_SHARE, type ShareAction, type ShareView } from "./shareView";

export interface MyScreen { readonly share: ScreenShare; readonly view: ShareView; /** The browser takes the picture, whether or not somebody sees it. */ readonly capturing: boolean; /** What the others see, for a small picture of it. */ readonly picture: LocalVideoTrack | null; act(action: ShareAction): void }

/** My shared screen. `place`: the office and the person it belongs to; null once the person has left for good. It never goes along to another one. */
export function useScreenShare({ snapshot, mode, voiceOff, me }: ShareFacts, place: string | null, audience: VoiceAudience, failed: (message: string) => void): MyScreen {
  const [shown, setShown] = useState<{ view: ShareView; picture: LocalTrack | null }>({ view: NO_SHARE, picture: null });
  const share = useMemo(() => {
    const rate = new ShareRate();
    const share: ScreenShare = new ScreenShare({
      capture: () => captureScreen(), publish: (room, track) => room.localParticipant.publishTrack(track, screenStartOptions(track)), unpublish: unpublishScreen,
      published: track => rate.published(track), unpublished: () => rate.stop(),
      show: (view, picture) => setShown({ view, picture }), audienceChanged: () => audience.refresh(), failed: error => failed(error.message),
    });
    audience.maySeeScreen = (kind, username) => share.maySee(kind, username);
    return share;
  }, [audience]);
  useEffect(() => share.know({ snapshot, mode, voiceOff, me }), [share, snapshot, mode, voiceOff, me]);
  useEffect(() => {
    if (place === null) share.stop();
    return () => share.stop();
  }, [share, place]);
  const act = (action: ShareAction) => {
    if (action === "stop") share.stop(); else if (action === "show") share.showToAll(); else if (action === "close") share.dismiss(); else void share.start();
  };
  return { share, act, view: shown.view, capturing: isCapturing(shown.view), picture: shown.picture as LocalVideoTrack | null };
}
