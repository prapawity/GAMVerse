import * as THREE from "three";

// The deck's outer hull (PROJECT_DOCS.md, Spaceship theme): a low bulwark with a glowing guide strip, tall hull ribs
// carrying a ring of viewport glass so the deck reads as the inside of a ship, and the hull slab beneath the deck.
// Shared geometry and materials: a few dozen meshes, built once per map.
const BULWARK_HEIGHT_M = 1.1;
const BULWARK_THICKNESS_M = 0.6;
const STRIP_HEIGHT_M = 0.08;
const RIB_HEIGHT_M = 7;
const RIB_SIZE_M = 0.6;
const RIB_SPACING_M = 12;
const HEADER_HEIGHT_M = 0.5;
const GLASS_OPACITY = 0.14;
const BULWARK_COLOR = "#8d97a3";
const RIB_COLOR = "#77818e";
const STRIP_COLOR = "#6fe3ff";
const GLASS_COLOR = "#a9dcff";

export function createHullRim(world: { width: number; depth: number }): THREE.Group {
  const group = new THREE.Group();
  group.name = "Ship hull rim";
  const bulwark = new THREE.MeshStandardMaterial({ color: BULWARK_COLOR, roughness: 0.55, metalness: 0.4 });
  const rib = new THREE.MeshStandardMaterial({ color: RIB_COLOR, roughness: 0.5, metalness: 0.45 });
  const strip = new THREE.MeshBasicMaterial({ color: STRIP_COLOR });
  const glass = new THREE.MeshPhysicalMaterial({ color: GLASS_COLOR, transparent: true, opacity: GLASS_OPACITY, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide });
  const halfW = world.width / 2, halfD = world.depth / 2;
  const box = (w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    // Hull pieces never take clicks: auto-move and the editor raycast the ground behind them.
    mesh.raycast = () => undefined;
    group.add(mesh);
    return mesh;
  };
  for (const [x, z, alongX, length] of [
    [0, -halfD, true, world.width + BULWARK_THICKNESS_M * 2],
    [0, halfD, true, world.width + BULWARK_THICKNESS_M * 2],
    [-halfW, 0, false, world.depth],
    [halfW, 0, false, world.depth],
  ] as const) {
    const w = alongX ? length : BULWARK_THICKNESS_M;
    const d = alongX ? BULWARK_THICKNESS_M : length;
    box(w, BULWARK_HEIGHT_M, d, bulwark, x, BULWARK_HEIGHT_M / 2, z);
    box(w + 0.02, STRIP_HEIGHT_M, d + 0.02, strip, x, BULWARK_HEIGHT_M - 0.2, z);
    // Viewport glass from the bulwark to the header beam, with ribs at a steady rhythm.
    const glassPane = box(alongX ? length : 0.04, RIB_HEIGHT_M - BULWARK_HEIGHT_M, alongX ? 0.04 : length, glass, x, (RIB_HEIGHT_M + BULWARK_HEIGHT_M) / 2, z);
    glassPane.renderOrder = 3;
    box(w, HEADER_HEIGHT_M, d, rib, x, RIB_HEIGHT_M - HEADER_HEIGHT_M / 2, z);
    box(w + 0.02, STRIP_HEIGHT_M, d + 0.02, strip, x, RIB_HEIGHT_M - HEADER_HEIGHT_M - 0.1, z);
    const count = Math.max(1, Math.round(length / RIB_SPACING_M));
    for (let index = 0; index <= count; index += 1) {
      const along = -length / 2 + index * length / count;
      box(RIB_SIZE_M, RIB_HEIGHT_M, RIB_SIZE_M, rib, alongX ? along : x, RIB_HEIGHT_M / 2, alongX ? z : along);
    }
  }
  // The hull below the deck is drawn by shipHull.ts.
  // The 3D scene puts the map's north-west corner at the origin.
  group.position.set(world.width / 2, 0, world.depth / 2);
  return group;
}
