import * as THREE from "three";
import { type ActivitySnapshot, type RoomLayoutProp } from "@gammyverse/shared";

import { shuttleDisplayPosition, shuttleLandingPosition } from "./badmintonVisual";
import { TennisWorld } from "./TennisWorld";
import { PingpongWorld } from "./PingpongWorld";
export { shuttleDisplayPosition } from "./badmintonVisual";
type Person = { x: number; z: number };
type Court = { root: THREE.Group; shuttle: THREE.Group; shadow: THREE.Mesh; landing: THREE.Group; trail: THREE.Group; markers: Map<string, THREE.Mesh> };
/** The server owns flight and scores. This view only smooths the latest flight snapshot. */
export class BadmintonWorld {
  private readonly pingpong: PingpongWorld;
  private readonly tennis: TennisWorld;
  private courts = new Map<string, Court>();
  private cork = new THREE.SphereGeometry(0.07, 8, 6);
  private feathers = new THREE.ConeGeometry(0.13, 0.23, 8, 1, true);
  private ring = new THREE.RingGeometry(0.34, 0.42, 24);
  private shadowShape = new THREE.CircleGeometry(0.14, 12);
  private landingShape = new THREE.RingGeometry(0.43, 0.52, 32);
  private landingInner = new THREE.RingGeometry(0.35, 0.43, 32);
  private trailShape = new THREE.SphereGeometry(0.055, 6, 4);
  private gold = new THREE.MeshBasicMaterial({ color: "#ffd348" });
  private dark = new THREE.MeshBasicMaterial({ color: "#17343d" });
  private white = new THREE.MeshLambertMaterial({ color: "#fffdf0", side: THREE.DoubleSide });
  private blue = new THREE.MeshBasicMaterial({ color: "#387dff", transparent: true, opacity: 0.8, depthWrite: false });
  private orange = new THREE.MeshBasicMaterial({ color: "#ff923d", transparent: true, opacity: 0.8, depthWrite: false });
  private shade = new THREE.MeshBasicMaterial({ color: "#142d30", transparent: true, opacity: 0.32, depthWrite: false });
  constructor(private scene: THREE.Scene) { this.pingpong = new PingpongWorld(scene); this.tennis = new TennisWorld(scene); }
  frame(props: readonly RoomLayoutProp[], states: readonly ActivitySnapshot[], nowMs: number, offsetX: number, offsetZ: number, heightAt: (x: number, z: number) => number, people: ReadonlyMap<string, Person>) {
    this.pingpong.frame(props, states, nowMs, offsetX, offsetZ, heightAt, people);
    this.tennis.frame(props, states, nowMs, offsetX, offsetZ, heightAt, people);
    const live = new Set<string>();
    for (const state of states) {
      const game = state.badminton;
      if (!game) continue;
      const prop = props.find(candidate => candidate.id === state.propId && candidate.asset === "activity-badminton");
      if (!prop) continue;
      live.add(prop.id);
      let court = this.courts.get(prop.id);
      if (!court) {
        const root = new THREE.Group(), shuttle = new THREE.Group();
        const cork = new THREE.Mesh(this.cork, this.white), feathers = new THREE.Mesh(this.feathers, this.white);
        feathers.rotation.x = Math.PI; feathers.position.y = 0.14;
        shuttle.add(cork, feathers); shuttle.name = "activity-badminton-shuttle";
        const shadow = new THREE.Mesh(this.shadowShape, this.shade); shadow.rotation.x = -Math.PI / 2;
        const landing = new THREE.Group(), outer = new THREE.Mesh(this.landingShape, this.dark), inner = new THREE.Mesh(this.landingInner, this.gold);
        outer.rotation.x = inner.rotation.x = -Math.PI / 2;
        landing.add(outer, inner); landing.name = "activity-badminton-landing";
        const trail = new THREE.Group();
        for (let i = 0; i < 6; i++) { const dot = new THREE.Mesh(this.trailShape, this.white); dot.scale.setScalar(1 - i / 8); trail.add(dot); }
        shuttle.scale.setScalar(1.35);
        root.add(shuttle, shadow, landing, trail); this.scene.add(root);
        court = { root, shuttle, shadow, landing, trail, markers: new Map() }; this.courts.set(prop.id, court);
      }
      court.root.position.set(prop.x + offsetX, heightAt(prop.x, prop.z), prop.z + offsetZ);
      court.root.rotation.y = prop.rotation;
      const point = game.rally ? shuttleDisplayPosition(game.shuttle, nowMs) : game.shuttle.position;
      court.shuttle.position.set(point.x, point.y, point.z);
      const velocity = game.shuttle.velocity;
      court.landing.visible = court.trail.visible = game.rally;
      if (game.rally) {
        const landing = shuttleLandingPosition(game.shuttle);
        court.landing.position.set(landing.x, landing.y, landing.z);
        const speed = Math.max(1, Math.hypot(velocity.x, velocity.y, velocity.z));
        court.trail.children.forEach((dot, i) => {
          const distanceM = (i + 1) * 0.14;
          dot.position.set(point.x - velocity.x / speed * distanceM, point.y - velocity.y / speed * distanceM, point.z - velocity.z / speed * distanceM);
        });
      }
      if (game.rally && Math.hypot(velocity.x, velocity.y, velocity.z) > 0.1)
        court.shuttle.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(velocity.x, velocity.y, velocity.z).normalize());
      court.shadow.position.set(point.x, 0.09, point.z);
      for (const [id, marker] of court.markers) {
        if (!state.players.some(player => player.sessionId === id)) { marker.removeFromParent(); court.markers.delete(id); }
        else marker.visible = false;
      }
      for (const player of state.players) {
        const position = people.get(player.sessionId); if (!position) continue;
        let marker = court.markers.get(player.sessionId);
        if (!marker) { marker = new THREE.Mesh(this.ring, player.team === "orange" ? this.orange : this.blue); marker.rotation.x = -Math.PI / 2; court.markers.set(player.sessionId, marker); court.root.add(marker); }
        const dx = position.x - prop.x, dz = position.z - prop.z, cosine = Math.cos(prop.rotation), sine = Math.sin(prop.rotation);
        marker.position.set(dx * cosine - dz * sine, 0.095, dx * sine + dz * cosine); marker.visible = true;
      }
    }
    for (const [id, court] of this.courts) if (!live.has(id)) { court.root.removeFromParent(); this.courts.delete(id); }
  }
  targetPosition(propId: string): THREE.Vector3 | undefined {
    const shuttle = this.courts.get(propId)?.shuttle;
    return shuttle?.visible ? shuttle.getWorldPosition(new THREE.Vector3()) : this.pingpong.targetPosition(propId) ?? this.tennis.targetPosition(propId);
  }
  dispose() { this.pingpong.dispose(); this.tennis.dispose(); for (const court of this.courts.values()) court.root.removeFromParent(); this.courts.clear(); for (const resource of [this.cork, this.feathers, this.ring, this.shadowShape, this.landingShape, this.landingInner, this.trailShape, this.gold, this.dark, this.white, this.blue, this.orange, this.shade]) resource.dispose(); }
}
