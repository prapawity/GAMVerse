import { useRef, useState } from "react";
import type { Room } from "livekit-client";
import { RemoteMediaViewerState } from "./remoteMediaState";

export function useRemoteMediaViewer() {
  const state = useRef(new RemoteMediaViewerState()).current;
  const [snapshot, setSnapshot] = useState(state.snapshot);
  return {
    ...snapshot,
    availableTiles: state.availableTiles,
    present: state.present,
    roomChanged(room: Room | null) { state.setRoom(room); setSnapshot(state.snapshot); },
    participantsChanged(room: Room) { if (state.refresh(room)) setSnapshot({ ...state.snapshot }); },
    open(key: string) { state.open(key); setSnapshot({ ...state.snapshot }); },
    /** Only matters while there are more cameras than places. */
    speakersChanged(room: Room) { if (state.snapshot.hiddenCameraCount > 0 && state.refresh(room)) setSnapshot({ ...state.snapshot }); },
    /** Safe to ask for in every draw: only a new face draws again. */
    pin(username: string | null) { if (state.pin(username)) setSnapshot({ ...state.snapshot }); },
    showAll() { state.showAll(); setSnapshot({ ...state.snapshot }); },
    toggleSize() { state.toggleSize(); setSnapshot(state.snapshot); },
  };
}
