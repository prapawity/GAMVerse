import * as THREE from "three";

// The ship around the walkable deck (PROJECT_DOCS.md, Spaceship theme): a long hull whose bow tapers past the east edge
// and carries a bridge, a stern block with glowing engines past the west edge, side sponsons, and armour layers that
// step inward below the deck. The deck itself stays the map's rectangle; everything here is decoration and ignores
// raycasts. About thirty meshes, shared materials.
/** The deck base is 0.22 m thick, centred 0.12 m below y = 0; the hull starts just under it. */
const DECK_DROP_M = 0.25;
const LAYER_COUNT = 4;
const LAYER_HEIGHT_M = 3.2;
const LAYER_INSET_RATIO = 0.07;
const BOW_LENGTH_RATIO = 0.32;
const STERN_LENGTH_M = 14;
const STERN_WIDTH_RATIO = 0.78;
const ENGINE_COUNT = 3;
const ENGINE_RADIUS_RATIO = 0.11;
const ENGINE_LENGTH_M = 10;
const SPONSON_WIDTH_M = 6;
const SPONSON_LENGTH_RATIO = 0.55;
const BRIDGE_HEIGHT_M = 5;
const PORTHOLE_SPACING_M = 4;
const PLATE_SEAM_SPACING_M = 9;
const COLORS = {
  hull: "#6b7582",
  hullDark: "#4b5360",
  plate: "#8c96a3",
  trim: "#6fe3ff",
  engine: "#3a414c",
  flame: "#7fe6ff",
  window: "#ffe2a8",
} as const;

const noRaycast = () => undefined;

/** Top-down outline of one hull layer (x along the ship, y across it), centred on the deck. */
function hullOutline(halfLength: number, halfBeam: number, bowLength: number): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(-halfLength, -halfBeam);
  shape.lineTo(halfLength, -halfBeam);
  shape.quadraticCurveTo(halfLength + bowLength * 0.7, -halfBeam * 0.55, halfLength + bowLength, 0);
  shape.quadraticCurveTo(halfLength + bowLength * 0.7, halfBeam * 0.55, halfLength, halfBeam);
  shape.lineTo(-halfLength, halfBeam);
  shape.closePath();
  return shape;
}

function extruded(shape: THREE.Shape, height: number, material: THREE.Material, topY: number): THREE.Mesh {
  // No bevel: a bevel grows the solid above its top face and would cover the deck, its floors and roads.
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: 16 });
  // Shapes are drawn in the x/y plane; lay them flat so y becomes the ship's beam (world z) and extrude downwards.
  geometry.rotateX(Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = topY;
  return mesh;
}

export function createShipHull(world: { width: number; depth: number }): THREE.Group {
  const group = new THREE.Group();
  group.name = "Ship hull";
  const hull = new THREE.MeshStandardMaterial({ color: COLORS.hull, roughness: 0.6, metalness: 0.45 });
  const hullDark = new THREE.MeshStandardMaterial({ color: COLORS.hullDark, roughness: 0.7, metalness: 0.4 });
  const plate = new THREE.MeshStandardMaterial({ color: COLORS.plate, roughness: 0.5, metalness: 0.5 });
  const trim = new THREE.MeshBasicMaterial({ color: COLORS.trim });
  const engine = new THREE.MeshStandardMaterial({ color: COLORS.engine, roughness: 0.4, metalness: 0.7 });
  const flame = new THREE.MeshBasicMaterial({ color: COLORS.flame, transparent: true, opacity: 0.85 });
  const windowLight = new THREE.MeshBasicMaterial({ color: COLORS.window });
  const add = (mesh: THREE.Mesh) => { mesh.raycast = noRaycast; group.add(mesh); return mesh; };
  const box = (w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number) =>
    add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material)).position.set(x, y, z);

  const halfLength = world.width / 2;
  const halfBeam = world.depth / 2;
  const bowLength = world.width * BOW_LENGTH_RATIO;
  // Armour layers step inward below the deck, so the ship reads as a tapering hull rather than a slab.
  for (let layer = 0; layer < LAYER_COUNT; layer += 1) {
    const inset = 1 - layer * LAYER_INSET_RATIO;
    const topY = -DECK_DROP_M - layer * LAYER_HEIGHT_M;
    add(extruded(hullOutline(halfLength * inset, halfBeam * inset, bowLength * inset), LAYER_HEIGHT_M - 0.6, layer % 2 ? hullDark : hull, topY));
    // A thin light seam between layers.
    add(extruded(hullOutline(halfLength * inset + 0.35, halfBeam * inset + 0.35, bowLength * inset + 0.35), 0.12, trim, topY - LAYER_HEIGHT_M + 0.55));
  }
  // Bow deck plating up to the tip and a bridge with a lit window band.
  // Bow plating sits flush with the deck surface beyond the east edge.
  add(extruded(hullOutline(0.01, halfBeam, bowLength), 0.4, plate, -0.02)).position.x = halfLength;
  const bridgeX = halfLength + bowLength * 0.28;
  box(bowLength * 0.3, BRIDGE_HEIGHT_M, halfBeam * 0.7, hull, bridgeX, BRIDGE_HEIGHT_M / 2, 0);
  box(bowLength * 0.3 + 0.05, 0.9, halfBeam * 0.7 + 0.05, windowLight, bridgeX, BRIDGE_HEIGHT_M - 1.4, 0);
  box(bowLength * 0.18, 1.2, halfBeam * 0.4, plate, bridgeX - bowLength * 0.03, BRIDGE_HEIGHT_M + 0.6, 0);
  // Stern block and engines past the west edge.
  const sternBeam = world.depth * STERN_WIDTH_RATIO;
  const sternX = -halfLength - STERN_LENGTH_M / 2;
  box(STERN_LENGTH_M, LAYER_HEIGHT_M * 2.2, sternBeam, hullDark, sternX, -LAYER_HEIGHT_M * 0.9, 0);
  const engineRadius = world.depth * ENGINE_RADIUS_RATIO;
  for (let index = 0; index < ENGINE_COUNT; index += 1) {
    const z = (index - (ENGINE_COUNT - 1) / 2) * sternBeam / ENGINE_COUNT;
    const nozzle = add(new THREE.Mesh(new THREE.CylinderGeometry(engineRadius, engineRadius * 1.25, ENGINE_LENGTH_M, 24, 1, true), engine));
    nozzle.rotation.z = Math.PI / 2;
    nozzle.position.set(-halfLength - STERN_LENGTH_M - ENGINE_LENGTH_M / 2, -LAYER_HEIGHT_M * 0.9, z);
    const glow = add(new THREE.Mesh(new THREE.CircleGeometry(engineRadius * 1.15, 24), flame));
    glow.rotation.y = -Math.PI / 2;
    glow.position.set(-halfLength - STERN_LENGTH_M - ENGINE_LENGTH_M + 0.2, -LAYER_HEIGHT_M * 0.9, z);
  }
  // Side sponsons with a trim stripe, like docking wings along the beam.
  for (const side of [-1, 1]) {
    const z = side * (halfBeam + SPONSON_WIDTH_M / 2);
    box(world.width * SPONSON_LENGTH_RATIO, LAYER_HEIGHT_M, SPONSON_WIDTH_M, hull, -world.width * 0.08, -LAYER_HEIGHT_M / 2 - DECK_DROP_M, z);
    box(world.width * SPONSON_LENGTH_RATIO + 0.1, 0.15, 0.1, trim, -world.width * 0.08, -0.4, z + side * SPONSON_WIDTH_M / 2);
  }
  // Detail so the large volumes do not read as plain boxes: rows of lit portholes along each sponson and the bridge,
  // stepped bridge tiers, and armour plate seams along the beam.
  const porthole = (x: number, y: number, z: number, alongX = true) => box(alongX ? 0.9 : 0.12, 0.45, alongX ? 0.12 : 0.9, windowLight, x, y, z);
  for (const side of [-1, 1]) {
    const faceZ = side * (halfBeam + SPONSON_WIDTH_M + 0.06);
    const length = world.width * SPONSON_LENGTH_RATIO;
    for (let along = -length / 2 + 2; along < length / 2 - 1; along += PORTHOLE_SPACING_M) porthole(-world.width * 0.08 + along, -LAYER_HEIGHT_M / 2, faceZ);
    for (let along = -halfLength; along < halfLength; along += PLATE_SEAM_SPACING_M) {
      box(0.12, LAYER_HEIGHT_M - 0.7, 0.08, hullDark, along, -DECK_DROP_M - LAYER_HEIGHT_M / 2, side * (halfBeam + 0.05));
    }
  }
  for (let tier = 1; tier <= 2; tier += 1) {
    const tierWidth = bowLength * (0.3 - tier * 0.07);
    box(tierWidth, 1.4, halfBeam * (0.7 - tier * 0.15), tier % 2 ? plate : hull, bridgeX - tier * 0.6, BRIDGE_HEIGHT_M + 0.6 + tier * 1.3, 0);
  }
  for (let index = -3; index <= 3; index += 1) porthole(bridgeX + bowLength * 0.15 + 0.07, BRIDGE_HEIGHT_M - 2.6, index * halfBeam * 0.09, false);
  // The 3D scene puts the map's north-west corner at the origin.
  group.position.set(world.width / 2, 0, world.depth / 2);
  return group;
}
