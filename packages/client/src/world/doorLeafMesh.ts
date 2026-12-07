import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { SHIP_PALETTE } from "./shipPalette";

export type DoorLeafSpec = {
  axis: "horizontal" | "vertical"; panelWidth: number; panelHeight: number; hingeThickness: number;
  leafWidth: number; wallThickness: number; inward: number; along: number;
};

let leafMaterial: THREE.MeshStandardMaterial | null = null;

function coloured(geometry: THREE.BufferGeometry, hex: string, x: number, y: number, z: number) {
  const part = geometry.toNonIndexed();
  geometry.dispose();
  part.translate(x, y, z);
  const color = new THREE.Color(hex);
  const colors = new Float32Array(part.getAttribute("position").count * 3);
  for (let i = 0; i < colors.length; i += 3) colors.set([color.r, color.g, color.b], i);
  part.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  part.deleteAttribute("uv");
  return part;
}

/** One door leaf (steel panel, inset and handle) as a single vertex-coloured mesh in its hinge's local space. */
export function createDoorLeafMesh(spec: DoorLeafSpec): THREE.Mesh {
  const { axis, panelWidth, panelHeight, hingeThickness, leafWidth, wallThickness, inward, along } = spec;
  const horizontal = axis === "horizontal";
  const out = wallThickness / 2 + hingeThickness / 2;
  const px = horizontal ? along * leafWidth / 2 : inward * out;
  const pz = horizontal ? inward * out : along * leafWidth / 2;
  const insetW = Math.max(0.08, panelWidth - 0.18), insetH = Math.max(0.12, panelHeight - 0.28);
  const face = hingeThickness / 2 + 0.009, knob = hingeThickness / 2 + 0.035;
  const knobAlong = along * (leafWidth / 2 - 0.16);
  const parts = [
    coloured(horizontal ? new THREE.BoxGeometry(panelWidth, panelHeight, hingeThickness) : new THREE.BoxGeometry(hingeThickness, panelHeight, panelWidth), SHIP_PALETTE.doorPanel, px, panelHeight / 2, pz),
    coloured(horizontal ? new THREE.BoxGeometry(insetW, insetH, 0.018) : new THREE.BoxGeometry(0.018, insetH, insetW), SHIP_PALETTE.doorInset,
      px + (horizontal ? 0 : inward * face), panelHeight / 2 + 0.01, pz + (horizontal ? inward * face : 0)),
    coloured(new THREE.SphereGeometry(0.045, 8, 6), SHIP_PALETTE.guideLight,
      px + (horizontal ? knobAlong : inward * knob), panelHeight * 0.48, pz + (horizontal ? inward * knob : knobAlong)),
  ];
  const geometry = mergeGeometries(parts)!;
  parts.forEach((part) => part.dispose());
  leafMaterial ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.4 });
  const mesh = new THREE.Mesh(geometry, leafMaterial);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.sharedRoomPropMaterials = true;
  return mesh;
}
