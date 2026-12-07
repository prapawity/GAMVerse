import manifest from "./sprites.generated.json";

/** Built by scripts/pixel-sprites/build.ts. Bundled so both views know synchronously which props have sprites. */
export type PixelSpriteEntry = { file: string; widthPx: number; heightPx: number; pxPerM: number; animation?: string;
  /** "fixed": a flat face (screen, mirror, picture) that keeps the prop's rotation in 3D instead of turning to the camera. */
  facing?: "fixed"; screenRect?: { x: number; y: number; w: number; h: number };
  /** Voxel props: one sprite per quarter turn (rotation.y = turn * PI/2), with the sprite's front edge offset from the prop centre. */
  rotations?: Array<{ file: string; widthPx: number; heightPx: number; groundOffsetM: number }> };

/** The sprite to draw for a prop's rotation, and how far below the prop centre its ground line sits. */
export function pixelSpriteForRotation(entry: PixelSpriteEntry, rotation: number, fallbackGroundOffsetM: number): { entry: PixelSpriteEntry; groundOffsetM: number } {
  if (!entry.rotations?.length) return { entry, groundOffsetM: fallbackGroundOffsetM };
  const turn = ((Math.round(rotation / (Math.PI / 2)) % 4) + 4) % 4;
  const view = entry.rotations[turn] ?? entry.rotations[0]!;
  return { entry: { ...entry, file: view.file, widthPx: view.widthPx, heightPx: view.heightPx, rotations: undefined }, groundOffsetM: view.groundOffsetM };
}
const ENTRIES = manifest as Record<string, PixelSpriteEntry>;

export function pixelSpriteEntry(asset: string): PixelSpriteEntry | undefined {
  return ENTRIES[asset];
}

/** Sprite size in metres: width across, height up (its bottom edge is the ground line). */
export function pixelSpriteSizeM(entry: PixelSpriteEntry): { widthM: number; heightM: number } {
  return { widthM: entry.widthPx / entry.pxPerM, heightM: entry.heightPx / entry.pxPerM };
}

class PixelSpriteImages {
  private readonly images = new Map<string, HTMLImageElement | null>();
  private readonly listeners = new Set<(file: string, image: HTMLImageElement) => void>();

  /** Called for every image as it loads (3D uses it to bake animation frames). */
  onLoad(listener: (file: string, image: HTMLImageElement) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  /** Bumped when an image finishes loading so cached 2D layers redraw. */
  revision = 0;

  get(entry: PixelSpriteEntry): HTMLImageElement | null {
    const cached = this.images.get(entry.file);
    if (cached !== undefined) return cached;
    this.images.set(entry.file, null);
    const image = new Image();
    image.src = entry.file;
    void image.decode().then(() => { this.images.set(entry.file, image); this.revision += 1; for (const listener of this.listeners) listener(entry.file, image); }, () => {});
    return null;
  }
}

export const pixelSpriteImages = new PixelSpriteImages();

/** Ship props draw Codex's pixel sprite in 2D, 3D and the prop cards (one art style); their box models stay as a fallback. */
export const prefersPixelSprite = (asset: string): boolean => asset.startsWith("ship-") && Boolean(ENTRIES[asset]);
