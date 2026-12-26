import * as THREE from "three";
import type { RoomLayout } from "@gammyverse/shared";
import { makeSign } from "../signTexture";
import { ROOM_SIGN_HEIGHT_M } from "./campusRooms";

const MAP_SIZE_SIGN_HEIGHT_M = 1.75;
/** Populate the existing hidden overlay; its visibility still belongs to the editor. */
export function addCampusEditGuides(mapEditOverlay: THREE.Group, mapWorld: { width: number; depth: number },
  roomLayout: RoomLayout | null, layoutHeightAt: (x: number, z: number) => number, arrival: string, sign = makeSign) {
  const mapFineLines: number[] = [];
  const mapMajorLines: number[] = [];
  const gridY = 0.005;
  for (let x = 0; x <= mapWorld.width; x += 1) {
    const target = x % 10 === 0 ? mapMajorLines : mapFineLines;
    target.push(x, gridY, 0, x, gridY, mapWorld.depth);
  }
  for (let z = 0; z <= mapWorld.depth; z += 1) {
    const target = z % 10 === 0 ? mapMajorLines : mapFineLines;
    target.push(0, gridY, z, mapWorld.width, gridY, z);
  }
  const makeGridLines = (positions: number[], color: number, opacity: number) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    const lines = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
    lines.renderOrder = 2;
    mapEditOverlay.add(lines);
  };
  makeGridLines(mapFineLines, 0x688b8a, 0.24);
  makeGridLines(mapMajorLines, 0x219ebc, 0.48);
  const mapBoundary = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0.035, 0), new THREE.Vector3(mapWorld.width, 0.035, 0),
      new THREE.Vector3(mapWorld.width, 0.035, mapWorld.depth), new THREE.Vector3(0, 0.035, mapWorld.depth),
    ]),
    // Keep the dimension outline behind walls and props. Disabling depth
    // testing drew this edge across any room built against the map boundary.
    new THREE.LineBasicMaterial({ color: 0x023047, depthTest: true, depthWrite: false }),
  );
  mapBoundary.renderOrder = 2;
  mapEditOverlay.add(mapBoundary);
  const widthLabel = sign(`${mapWorld.width} m`, MAP_SIZE_SIGN_HEIGHT_M);
  widthLabel.position.set(mapWorld.width / 2, 0.7, 3.5);
  mapEditOverlay.add(widthLabel);
  const depthLabel = sign(`${mapWorld.depth} m`, MAP_SIZE_SIGN_HEIGHT_M);
  depthLabel.position.set(3.5, 0.7, mapWorld.depth / 2);
  mapEditOverlay.add(depthLabel);
  const spawnMarker = new THREE.Group();
  spawnMarker.name = "Default player spawn point";
  const spawnRing = new THREE.Mesh(new THREE.CircleGeometry(1.15, 32), new THREE.MeshBasicMaterial({ color: 0xfb8500, transparent: true, opacity: 0.26, depthTest: false }));
  spawnRing.rotation.x = -Math.PI / 2;
  spawnRing.position.y = 0.06;
  spawnMarker.add(spawnRing);
  const spawnPin = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 0.9, 12), new THREE.MeshStandardMaterial({ color: 0xfb8500, roughness: 0.45 }));
  spawnPin.position.y = 0.52;
  spawnPin.castShadow = true;
  spawnMarker.add(spawnPin);
  const spawnHead = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), new THREE.MeshStandardMaterial({ color: 0xffb703, roughness: 0.35 }));
  spawnHead.position.y = 1.08;
  spawnHead.castShadow = true;
  spawnMarker.add(spawnHead);
  const spawnLabel = sign(arrival, ROOM_SIGN_HEIGHT_M);
  spawnLabel.position.y = 1.72;
  spawnMarker.add(spawnLabel);
  const spawnPoint = roomLayout?.spawnPoint ?? { x: 0, z: 0 };
  spawnMarker.position.set(spawnPoint.x + mapWorld.width / 2, layoutHeightAt(spawnPoint.x, spawnPoint.z), spawnPoint.z + mapWorld.depth / 2);
  mapEditOverlay.add(spawnMarker);
}
