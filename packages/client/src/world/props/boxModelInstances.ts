import * as THREE from "three";
import { boxModelGeometry, boxModelMaterial } from "../../assets/boxModels/boxModels";

// Draws every placed prop of one box model in a single InstancedMesh: an office with 3,000 props of ~120 kinds
// becomes ~120 draw calls (twice that with the shadow pass) instead of ~3,000. Each prop gets a proxy Object3D that
// carries its position and a `visible` flag, so distance culling and covered-room hiding work as for normal props.
const INITIAL_CAPACITY = 16;
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

type Slot = { matrix: THREE.Matrix4; visible: boolean; index: number };

class ModelBatch {
  mesh: THREE.InstancedMesh;
  readonly slots: Slot[] = [];
  constructor(private readonly id: string, private readonly parent: THREE.Object3D) {
    this.mesh = this.create(INITIAL_CAPACITY);
  }
  private create(capacity: number) {
    const mesh = new THREE.InstancedMesh(boxModelGeometry(this.id), boxModelMaterial(this.id), capacity);
    mesh.count = 0;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    // Instances spread over the whole campus; per-instance culling is done by the proxies' visibility instead.
    mesh.frustumCulled = false;
    mesh.userData.sharedRoomPropGeometry = true;
    mesh.userData.sharedRoomPropMaterials = true;
    this.parent.add(mesh);
    return mesh;
  }
  add(matrix: THREE.Matrix4): Slot {
    if (this.slots.length === this.mesh.instanceMatrix.count) {
      const old = this.mesh;
      this.mesh = this.create(old.instanceMatrix.count * 2);
      old.removeFromParent();
      old.dispose();
      for (const slot of this.slots) this.write(slot);
    }
    const slot: Slot = { matrix, visible: true, index: this.slots.length };
    this.slots.push(slot);
    this.mesh.count = this.slots.length;
    this.write(slot);
    return slot;
  }
  remove(slot: Slot) {
    const last = this.slots.pop()!;
    if (last !== slot) {
      last.index = slot.index;
      this.slots[slot.index] = last;
      this.write(last);
    }
    this.mesh.count = this.slots.length;
  }
  write(slot: Slot) {
    this.mesh.setMatrixAt(slot.index, slot.visible ? slot.matrix : HIDDEN);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export class BoxModelInstances {
  private readonly batches = new Map<string, ModelBatch>();
  constructor(private readonly parent: THREE.Object3D) {}

  /** Places one prop; returns its proxy (not in the scene). Call `dispose` on the proxy's userData to remove it. */
  add(modelId: string, position: THREE.Vector3, rotationRad: number, propId: string): THREE.Object3D & { release(): void } {
    let batch = this.batches.get(modelId);
    if (!batch) this.batches.set(modelId, batch = new ModelBatch(modelId, this.parent));
    const matrix = new THREE.Matrix4().compose(position, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotationRad), new THREE.Vector3(1, 1, 1));
    const slot = batch.add(matrix);
    const owner = batch;
    // The proxy sits in the scene with no geometry (nothing to draw or hit) so editor code that looks up a prop's
    // root by id (action menu anchor, live drag moves) still finds it; moving it moves the instance via syncInstance.
    const proxy = new THREE.Object3D() as THREE.Object3D & { release(): void };
    proxy.position.copy(position);
    proxy.rotation.y = rotationRad;
    proxy.userData.officeMapPropId = propId;
    proxy.userData.roomPropId = propId;
    proxy.userData.boxModelId = modelId;
    proxy.userData.syncInstance = () => {
      proxy.updateMatrix();
      slot.matrix.copy(proxy.matrix);
      owner.write(slot);
    };
    this.parent.add(proxy);
    Object.defineProperty(proxy, "visible", {
      get: () => slot.visible,
      set: (value: boolean) => { if (slot.visible !== value) { slot.visible = value; owner.write(slot); } },
    });
    let released = false;
    proxy.release = () => { if (!released) { released = true; owner.remove(slot); proxy.removeFromParent(); } };
    return proxy;
  }

  /** Total instances, for diagnostics and tests. */
  count() { let total = 0; for (const batch of this.batches.values()) total += batch.slots.length; return total; }

  dispose() {
    for (const batch of this.batches.values()) { batch.mesh.removeFromParent(); batch.mesh.dispose(); }
    this.batches.clear();
  }
}
