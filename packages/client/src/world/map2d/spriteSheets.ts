import { ART_LAYER_PX, FacePacker } from "../../assets/voxelArt/facePacker";

/** Air between two pictures, so that a softly scaled one shows nothing of its neighbour. */
const AIR_PX = 1;

export type SheetPlace<Sheet> = { canvas: Sheet; left: number; top: number };

/**
 * Many small pictures on a few large canvases. A canvas of its own costs the graphics card tens of kilobytes however small
 * it is, and a map has thousands of pictures. Places are never given back: a picture stays as long as the page.
 */
export class SpriteSheets<Sheet> {
  private readonly packer: FacePacker;
  private readonly sheets: Sheet[] = [];

  constructor(private readonly newSheet: (width: number, height: number) => Sheet, private readonly sidePx = ART_LAYER_PX) { this.packer = new FacePacker(sidePx); }

  place(width: number, height: number): SheetPlace<Sheet> {
    const wide = width + AIR_PX, high = height + AIR_PX;
    // Large pictures would leave most of a sheet empty.
    if (Math.max(wide, high) > this.sidePx / 2) return { canvas: this.newSheet(width, height), left: 0, top: 0 };
    const { x, y, layer } = this.packer.place(wide, high);
    return { canvas: (this.sheets[layer] ??= this.newSheet(this.sidePx, this.sidePx)), left: x, top: y };
  }
}
