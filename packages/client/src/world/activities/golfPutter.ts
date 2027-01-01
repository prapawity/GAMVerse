import * as THREE from "three";
/** A light steel shaft and flat putter head, built in metres. */
export function createGolfPutter(material: (color: string) => THREE.Material, geometry: (g: THREE.BufferGeometry) => THREE.BufferGeometry) {
  const root = new THREE.Group(), shaft = new THREE.Mesh(geometry(new THREE.CylinderGeometry(.012, .012, .8, 6)), material('#c4d6dd')), head = new THREE.Mesh(geometry(new THREE.BoxGeometry(.25, .07, .1)), material('#3b5163'));
  shaft.position.y = -.3;
  head.position.set(0, -.72, 0);
  root.add(shaft, head);
  return root;
}
