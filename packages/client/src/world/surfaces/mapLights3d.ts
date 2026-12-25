import * as THREE from "three";
import { artModelDef, ART_VOXELS_PER_M, lightPoolOf, type GroundHeight, type LightPool, type RoomLayoutProp } from "@gammyverse/shared";

/** Just above the ground and the rugs on it. */
const LIGHT_HEIGHT_M = 0.07;

function poolMesh(pool: LightPool, count: number): THREE.InstancedMesh {
  const data = new Uint8Array(pool.width * pool.height * 4), width = pool.width / ART_VOXELS_PER_M, depth = pool.height / ART_VOXELS_PER_M;
  pool.alpha.forEach((alpha, i) => data.set([pool.colour >> 16, (pool.colour >> 8) & 255, pool.colour & 255, Math.round(alpha * 255)], i * 4));
  const texture = new THREE.DataTexture(data, pool.width, pool.height);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  // Row 0 of the picture is its north edge, which is where v = 0 has to be.
  const geometry = new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2).translate(width / 2 - pool.originX / ART_VOXELS_PER_M, 0, depth / 2 - pool.originY / ART_VOXELS_PER_M);
  const uv = geometry.getAttribute("uv") as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i += 1) uv.setY(i, 1 - uv.getY(i));
  const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }), count);
  mesh.renderOrder = 1;
  mesh.frustumCulled = false;
  return mesh;
}

/** Light of lamps and windows on the ground. Real lights would cost far too much with a hundred lamps. */
export class MapLights3d {
  readonly root = new THREE.Group();

  constructor(private readonly offset: { x: number; z: number }, private readonly heightAt: GroundHeight = () => 0) { this.root.name = "Light on the ground"; }

  /** Shows the light of these props. Call it again when props were added, moved or removed. */
  show(props: readonly RoomLayoutProp[]): void {
    this.clear();
    const byAsset = new Map<string, RoomLayoutProp[]>();
    for (const prop of props) {
      const def = artModelDef(prop.asset);
      if (!def || !(def.light || def.category === "windows")) continue;
      const list = byAsset.get(prop.asset);
      if (list) list.push(prop); else byAsset.set(prop.asset, [prop]);
    }
    const matrix = new THREE.Matrix4();
    for (const [asset, list] of byAsset) {
      const pool = lightPoolOf(artModelDef(asset)!);
      if (!pool) continue;
      const mesh = poolMesh(pool, list.length);
      list.forEach((prop, i) => mesh.setMatrixAt(i, matrix.makeRotationY(prop.rotation).setPosition(prop.x + this.offset.x, LIGHT_HEIGHT_M + this.heightAt(prop.x, prop.z), prop.z + this.offset.z)));
      this.root.add(mesh);
    }
  }

  private clear(): void {
    for (const child of [...this.root.children]) {
      const mesh = child as THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
      mesh.geometry.dispose(); mesh.material.map?.dispose(); mesh.material.dispose(); mesh.dispose();
      this.root.remove(mesh);
    }
  }
  dispose(): void { this.clear(); }
}
