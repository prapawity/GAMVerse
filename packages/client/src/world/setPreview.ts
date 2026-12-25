import * as THREE from "three";
import { roomPropDefinition, type RoomLayoutProp } from "@gammyverse/shared";

/** What a ready-made set would look like around a place on the floor, in map metres from the middle; null while no set is in hand. */
export type PreviewSet = (at: { x: number; z: number }) => { props: readonly RoomLayoutProp[]; refused: string | null } | null;
export type PreviewBox = { x: number; y: number; z: number; width: number; height: number; depth: number };

const FREE_COLOR = "#2a9d8f", REFUSED_COLOR = "#e63946", BOX_OPACITY = 0.5;
/** Flat things still get a box that can be seen. Metres. */
const MIN_BOX_HEIGHT_M = 0.08;

/** One box for each thing of the set, as large as the thing. */
export function previewBoxes(props: readonly RoomLayoutProp[]): PreviewBox[] {
  return props.map((prop) => {
    const definition = roomPropDefinition(prop.asset), sideways = Math.abs(Math.sin(prop.rotation)) > Math.SQRT1_2;
    const width = definition?.width ?? prop.width ?? 1, depth = definition?.depth ?? prop.depth ?? 1, height = Math.max(MIN_BOX_HEIGHT_M, definition?.height ?? 0);
    return { x: prop.x, y: (prop.elevation ?? 0) + height / 2, z: prop.z, width: sideways ? depth : width, height, depth: sideways ? width : depth };
  });
}

/** Draws the whole set as see-through boxes: green where it fits, red where it does not. */
export class SetPreview {
  readonly group = new THREE.Group();
  private readonly geometry = new THREE.BoxGeometry(1, 1, 1);
  private readonly material = new THREE.MeshBasicMaterial({ transparent: true, opacity: BOX_OPACITY, depthWrite: false });
  private last: { preview: PreviewSet; x: number; z: number } | null = null;

  /** Returns whether a set is in hand, so that the caller hides the preview of a single thing. */
  frame(preview: PreviewSet | undefined, at: { x: number; z: number }, visible: boolean): boolean {
    if (!visible || !preview) { this.group.visible = false; return false; }
    // Nothing moved and nothing was built since the last frame.
    if (this.last?.preview === preview && this.last.x === at.x && this.last.z === at.z) return this.group.visible;
    this.last = { preview, ...at };
    const plan = preview(at);
    this.group.visible = plan !== null;
    if (!plan) return false;
    this.material.color.set(plan.refused ? REFUSED_COLOR : FREE_COLOR);
    this.group.clear();
    for (const box of previewBoxes(plan.props)) {
      const mesh = new THREE.Mesh(this.geometry, this.material);
      mesh.position.set(box.x, box.y, box.z); mesh.scale.set(box.width, box.height, box.depth);
      this.group.add(mesh);
    }
    return true;
  }

  dispose() { this.geometry.dispose(); this.material.dispose(); }
}
