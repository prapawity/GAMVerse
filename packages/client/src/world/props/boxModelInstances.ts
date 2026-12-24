import * as THREE from "three";
import { boxModelGeometry, boxModelMaterial } from "../../assets/boxModels/boxModels";

// Every placed prop of every model is drawn by one BatchedMesh: an office with 2,300 props of 340 kinds is one draw call
// (plus one for its shadows), and props outside the camera's view are skipped one by one. Each prop gets a proxy Object3D
// that carries its position and a `visible` flag, so covered-room hiding and the editor work as for normal objects.
const FIRST_PROPS = 256;
const FIRST_VERTICES = 1 << 16;
const FIRST_INDICES = FIRST_VERTICES * 1.5;
const UP = new THREE.Vector3(0, 1, 0);
const FULL_SIZE = new THREE.Vector3(1, 1, 1);

export type PropProxy = THREE.Object3D & { release(): void };

export class BoxModelInstances {
  private mesh: THREE.BatchedMesh | null = null;
  private readonly geometryIds = new Map<string, number>();
  private live = 0;
  private vertices = 0;
  private indices = 0;
  constructor(private readonly parent: THREE.Object3D) {}

  /** Places one prop and returns its proxy. The proxy's `release` removes the prop again. */
  add(modelId: string, position: THREE.Vector3, rotationRad: number, propId: string): PropProxy {
    const mesh = this.mesh ??= this.create();
    const geometryId = this.geometryIdFor(mesh, modelId);
    if (this.live === mesh.maxInstanceCount) mesh.setInstanceCount(mesh.maxInstanceCount * 2);
    const instance = mesh.addInstance(geometryId);
    this.live += 1;
    mesh.setMatrixAt(instance, new THREE.Matrix4().compose(position, new THREE.Quaternion().setFromAxisAngle(UP, rotationRad), FULL_SIZE));
    return this.proxyFor(mesh, instance, modelId, position, rotationRad, propId);
  }

  private create(): THREE.BatchedMesh {
    const mesh = new THREE.BatchedMesh(FIRST_PROPS, FIRST_VERTICES, FIRST_INDICES, boxModelMaterial());
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    // The batch spans the whole campus and tests each prop itself; ordering near to far costs more than it saves here.
    mesh.frustumCulled = false;
    mesh.sortObjects = false;
    mesh.userData.sharedRoomPropGeometry = true;
    mesh.userData.sharedRoomPropMaterials = true;
    // Clicks are resolved from prop positions (mapPropHitTargets.ts), never by testing the batch's triangles.
    mesh.raycast = () => {};
    this.parent.add(mesh);
    return mesh;
  }

  private geometryIdFor(mesh: THREE.BatchedMesh, modelId: string): number {
    const known = this.geometryIds.get(modelId);
    if (known !== undefined) return known;
    const geometry = boxModelGeometry(modelId);
    this.vertices += geometry.getAttribute("position").count;
    this.indices += geometry.index!.count;
    const room = mesh.geometry.getAttribute("position")?.count ?? FIRST_VERTICES, indexRoom = mesh.geometry.index?.count ?? FIRST_INDICES;
    if (this.vertices > room || this.indices > indexRoom) mesh.setGeometrySize(Math.max(room * 2, this.vertices), Math.max(indexRoom * 2, this.indices));
    const id = mesh.addGeometry(geometry);
    this.geometryIds.set(modelId, id);
    return id;
  }

  private proxyFor(mesh: THREE.BatchedMesh, instance: number, modelId: string, position: THREE.Vector3, rotationRad: number, propId: string): PropProxy {
    // The proxy sits in the scene with no geometry (nothing to draw or hit) so editor code that looks up a prop's
    // root by id (action menu anchor, live drag moves) still finds it; moving it moves the instance via syncInstance.
    const proxy = new THREE.Object3D() as PropProxy;
    proxy.position.copy(position);
    proxy.rotation.y = rotationRad;
    proxy.userData.officeMapPropId = propId;
    proxy.userData.roomPropId = propId;
    proxy.userData.boxModelId = modelId;
    let released = false, visible = true;
    proxy.userData.syncInstance = () => {
      if (released) return;
      proxy.updateMatrix();
      mesh.setMatrixAt(instance, proxy.matrix);
    };
    Object.defineProperty(proxy, "visible", {
      get: () => visible,
      set: (value: boolean) => {
        if (visible === value) return;
        visible = value;
        if (!released) mesh.setVisibleAt(instance, value);
      },
    });
    proxy.release = () => {
      if (released) return;
      released = true;
      this.live -= 1;
      if (this.mesh === mesh) mesh.deleteInstance(instance);
      proxy.removeFromParent();
    };
    this.parent.add(proxy);
    return proxy;
  }

  /** Placed props, for diagnostics and tests. */
  count(): number { return this.live; }

  dispose(): void {
    this.mesh?.removeFromParent();
    this.mesh?.dispose();
    this.mesh = null;
    this.geometryIds.clear();
    this.live = this.vertices = this.indices = 0;
  }
}
