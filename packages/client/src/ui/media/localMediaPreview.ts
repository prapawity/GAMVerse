import type { LocalVideoTrack, Room } from "livekit-client";
import type { LocalPreviewTile } from "./localPreviewTile";

type PreviewRoom = { localParticipant: Pick<Room["localParticipant"], "videoTrackPublications"> };
/** Keep enabled-camera detection separate from the exact camera-source rule for preview tiles. */
export function localMediaPreview(room: PreviewRoom) {
  const publications = [...room.localParticipant.videoTrackPublications.values()].filter(publication => publication.track && !publication.isMuted);
  const cameraEnabled = publications.some(publication => String(publication.source ?? publication.track?.source).toLowerCase().includes("camera"));
  const previews = publications.flatMap((publication): LocalPreviewTile[] => {
    const track = publication.track as LocalVideoTrack | undefined;
    return track && String(publication.source) === "camera" ? [{ source: "camera", track }] : [];
  }).filter((tile, index, all) => all.findIndex(other => other.track === tile.track) === index);
  return { cameraEnabled, previews };
}
export function keepLocalPreviewTiles(current: readonly LocalPreviewTile[], previews: LocalPreviewTile[]): readonly LocalPreviewTile[] {
  return current.length === previews.length && current.every((tile, index) => tile.track === previews[index]!.track) ? current : previews;
}
