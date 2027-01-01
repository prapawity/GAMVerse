import * as THREE from "three";
import { artGeometry } from "../voxelArt/artGeometry";
import { createArtMaterial } from "../voxelArt/artMaterial";
import { ArtTexture } from "../voxelArt/artTexture";
import type { ModelShape } from "../voxelArt/modelShape";
import { modelShapeOf } from "./modelGrids";
import { orderModelShape } from "./modelThread";

export { artGridOf, boxModelFor, sculptedGrid } from "./modelGrids";

const geometries = new Map<string, THREE.BufferGeometry>();
const loading = new Map<string, Promise<THREE.BufferGeometry>>();
let material: THREE.MeshLambertMaterial | null = null;

let artTexture: ArtTexture | undefined;
const sharedArtTexture = () => (artTexture ??= new ArtTexture());
/** Call it once for every new renderer, before it draws models. */
export const uploadModelPictures = (renderer: Pick<THREE.WebGLRenderer, "initTexture">): void => sharedArtTexture().uploadAllTo(renderer);

function keep(id: string, shape: ModelShape): THREE.BufferGeometry {
  // The unused alpha channel carries a foliage mask through instancing and batching.
  if (/^(gv-)?(tree(?!-stump)|bush|grass|flower|fern|hedge|bamboo)(-|$)/.test(id)) {
    for (let i = 3; i < shape.mean.length; i += 4) shape.mean[i] = 0;
  }
  // Village windmill sails occupy the front four voxel slices of the original model.
  if (id.startsWith("gv-windmill-")) {
    for (let i=0;i<shape.position.length;i+=12) {
      if (Math.min(shape.position[i+2]!,shape.position[i+5]!,shape.position[i+8]!,shape.position[i+11]!) < 17.5/32) continue;
      // The masonry and front of the door touch the same plane below the rotor.
      if (Math.min(shape.position[i+1]!,shape.position[i+4]!,shape.position[i+7]!,shape.position[i+10]!) < 22/32) continue;
      if (shape.position[i+2] === 17.5/32 && shape.normal[i/3*4+2]! > 0) continue;
      for (let j=0;j<4;j++) shape.mean[(i/3+j)*4+3]=192;
    }
  }
  const geometry = artGeometry(shape, sharedArtTexture());
  geometries.set(id, geometry);
  return geometry;
}
/** Shared geometry of a model (cached; never dispose it). Builds a new model at once: the running game asks `loadBoxModelGeometry`. */
export const boxModelGeometry = (id: string): THREE.BufferGeometry => geometries.get(id) ?? keep(id, modelShapeOf(id));

/** The same geometry, built without holding up the game. */
export function loadBoxModelGeometry(id: string): Promise<THREE.BufferGeometry> {
  const known = geometries.get(id);
  if (known) return Promise.resolve(known);
  let pending = loading.get(id);
  if (!pending) loading.set(id, pending = orderModelShape(id).then((shape) => geometries.get(id) ?? keep(id, shape)).finally(() => loading.delete(id)));
  return pending;
}

/** The one material every model shares (never dispose it). */
export const boxModelMaterial = (): THREE.MeshLambertMaterial => (material ??= createArtMaterial(sharedArtTexture()));

/** One mesh at real size standing on y = 0; geometry and material are shared, so callers must not dispose them. */
export function createBoxModelObject(id: string): THREE.Group {
  const mesh = new THREE.Mesh(boxModelGeometry(id), boxModelMaterial());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.sharedRoomPropGeometry = true;
  mesh.userData.sharedRoomPropMaterials = true;
  const group = new THREE.Group();
  group.userData.realScale = true;
  group.add(mesh);
  return group;
}

/** The same object, built without holding up the game. */
export const loadBoxModelObject = (id: string): Promise<THREE.Group> => loadBoxModelGeometry(id).then(() => createBoxModelObject(id));
