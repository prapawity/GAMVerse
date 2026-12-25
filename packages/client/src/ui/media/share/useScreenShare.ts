import { useEffect, useMemo, useState } from "react";
import type { LocalTrack, LocalVideoTrack } from "livekit-client";
import type { VoiceAudience } from "../voiceAudience";
import { connectScreenShare } from "./connectScreenShare";
import type { ScreenShare, ShareFacts } from "./screenShare";
import { NO_SHARE, type ShareAction, type ShareView } from "./shareView";
import { useShareTitle } from "./useShareTitle";

export interface MyScreen { readonly share: ScreenShare; readonly view: ShareView; /** What the others see, for a small picture of it. */ readonly picture: LocalVideoTrack | null; act(action: ShareAction): void }

/** My shared screen. `place`: the office and the person it belongs to; null once the person has left for good. */
export function useScreenShare({ snapshot, mode, voiceOff, me }: ShareFacts, place: string | null, audience: VoiceAudience, failed: (message: string) => void): MyScreen {
  const [shown, setShown] = useState<{ view: ShareView; picture: LocalTrack | null }>({ view: NO_SHARE, picture: null });
  const link = useMemo(() => connectScreenShare({ audience, failed, show: (view, picture) => setShown({ view, picture }) }), [audience]);
  useEffect(() => link.share.know({ snapshot, mode, voiceOff, me }), [link, snapshot, mode, voiceOff, me]);
  useEffect(() => { link.enter(place); return () => link.enter(null); }, [link, place]);
  useShareTitle(shown.view);
  return { share: link.share, act: link.act, view: shown.view, picture: shown.picture as LocalVideoTrack | null };
}
