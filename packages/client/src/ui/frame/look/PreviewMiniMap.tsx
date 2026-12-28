import { useRef, useSyncExternalStore } from "react";
import type { RoomLayout } from "@gammyverse/shared";
import { MiniMapPicture } from "../../zoneMap/MiniMapPicture";
import type { FrameStore } from "../frameStore";
import { figuresOf } from "./StillMap";

/** Same geometry renderer with the gallery's synthetic authoritative positions. */
const LAYOUT: RoomLayout = {
  version: 1, dimensions: { width: 64, depth: 48 }, props: [], walls: [], doors: [],
  zones: [
    { id: "team-1", name: "Team", kind: "private", x: 19, z: -13, width: 10, depth: 9, color: "#a9cdec" },
    { id: "meeting-1", name: "Meeting", kind: "meeting", x: 8, z: -7, width: 8, depth: 6, color: "#6cb6da" },
    { id: "common", name: "Common", kind: "place", x: 7, z: -17, width: 9, depth: 7, color: "#f0b550" },
  ],
};
export function PreviewMiniMap({ store }: { store: FrameStore }) {
  const state = useSyncExternalStore(store.subscribe, store.get), own = figuresOf(state, state.me.name)[0];
  const players = useRef<ReadonlyMap<string, { x: number; z: number; rotation: number }>>(new Map()), session = useRef("me");
  const cameraYaw = useRef(-Math.PI / 2);
  cameraYaw.current = state.map.view === "eyes" || state.map.behindMe ? -Math.PI / 2 : 0;
  players.current = new Map([["me", { ...own.at, rotation: Math.PI / 2 }]]);
  return <MiniMapPicture layout={LAYOUT} playersRef={players} localSessionIdRef={session} cameraYawRef={state.map.view === "2d" ? undefined : cameraYaw} />;
}