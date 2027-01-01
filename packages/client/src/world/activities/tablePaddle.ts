import * as THREE from "three";

const HEAD_RADIUS_M = 0.115, HEAD_Y_M = 0.2, GRIP_LENGTH_M = 0.16, PADDLE_DEPTH_M = 0.025;
/** A solid red rubber face and a dark reverse face distinguish the table paddle. */
export function createTablePaddle(material: (color: string) => THREE.Material, geometry: <T extends THREE.BufferGeometry>(shape: T) => T) {
  const root = new THREE.Group();
  const face = geometry(new THREE.CylinderGeometry(HEAD_RADIUS_M, HEAD_RADIUS_M, PADDLE_DEPTH_M, 24)), grip = geometry(new THREE.CylinderGeometry(0.018, 0.018, GRIP_LENGTH_M, 8));
  const rubber = new THREE.Mesh(face, material("#ed4948")), reverse = new THREE.Mesh(face, material("#263340")), handle = new THREE.Mesh(grip, material("#dab77c"));
  rubber.rotation.x = reverse.rotation.x = Math.PI / 2; rubber.scale.x = reverse.scale.x = 0.86;
  rubber.position.set(0, HEAD_Y_M, -PADDLE_DEPTH_M / 3); reverse.position.set(0, HEAD_Y_M, PADDLE_DEPTH_M / 3); handle.position.y = GRIP_LENGTH_M / 2;
  root.add(reverse, rubber, handle); return root;
}
