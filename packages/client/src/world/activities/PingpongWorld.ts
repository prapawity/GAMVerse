import * as THREE from "three";
import { type ActivitySnapshot, type RoomLayoutProp, PINGPONG_TABLE_HEIGHT_M, PINGPONG_TABLE_WIDTH_M, PINGPONG_TABLE_DEPTH_M } from "@gammyverse/shared";
import { pingpongBouncePosition, pingpongDisplayPosition } from "./pingpongVisual";

const BALL_RADIUS_M = 0.075, MARKER_RADIUS_M = 0.36, TRAIL_STEP_M = 0.09, TRAIL_DOTS = 5;
const FLOOR_LIFT_M = 0.09, BOUNCE_RADIUS_M = 0.21;
type Court = { root: THREE.Group; ball: THREE.Mesh; shadow: THREE.Mesh; bounce: THREE.Mesh; trail: THREE.Group; markers: Map<string, THREE.Mesh> };
/** Table tennis overlays follow snapshots and the placed table's orientation. */
export class PingpongWorld {
  private courts = new Map<string, Court>();
  private sphere = new THREE.SphereGeometry(BALL_RADIUS_M, 12, 8);
  private circle = new THREE.CircleGeometry(BALL_RADIUS_M, 12);
  private ring = new THREE.RingGeometry(MARKER_RADIUS_M, MARKER_RADIUS_M + 0.06, 24);
  private bounceRing = new THREE.RingGeometry(BOUNCE_RADIUS_M, BOUNCE_RADIUS_M + 0.04, 24);
  private white = new THREE.MeshBasicMaterial({ color: "#fffdef" });
  private gold = new THREE.MeshBasicMaterial({ color: "#ffcf46" });
  private shade = new THREE.MeshBasicMaterial({ color: "#14332d", transparent: true, opacity: 0.45 });
  private blue = new THREE.MeshBasicMaterial({ color: "#387dff" });
  private orange = new THREE.MeshBasicMaterial({ color: "#ff923d" });
  constructor(private scene: THREE.Scene) {}
  frame(props: readonly RoomLayoutProp[], states: readonly ActivitySnapshot[], nowMs: number, offsetX: number, offsetZ: number, heightAt: (x: number, z: number) => number, people: ReadonlyMap<string, { x: number; z: number }>) {
    const live = new Set<string>();
    for (const state of states) {
      const game = state.pingpong;
      const prop = game && props.find(p => p.id === state.propId && p.asset === "activity-pingpong");
      if (!game || !prop) continue;
      live.add(prop.id);
      let court = this.courts.get(prop.id);
      if (!court) {
        const root = new THREE.Group(), ball = new THREE.Mesh(this.sphere, this.white), shadow = new THREE.Mesh(this.circle, this.shade), bounce = new THREE.Mesh(this.bounceRing, this.gold), trail = new THREE.Group();
        ball.name = "activity-pingpong-ball"; bounce.name = "activity-pingpong-bounce";
        shadow.rotation.x = bounce.rotation.x = -Math.PI / 2;
        for (let i = 0; i < TRAIL_DOTS; i++) { const dot = new THREE.Mesh(this.sphere, this.gold); dot.scale.setScalar(0.55 * (1 - i / TRAIL_DOTS)); trail.add(dot); }
        root.add(ball, shadow, bounce, trail); this.scene.add(root);
        court = { root, ball, shadow, bounce, trail, markers: new Map() }; this.courts.set(prop.id, court);
      }
      court.root.position.set(prop.x + offsetX, heightAt(prop.x, prop.z), prop.z + offsetZ); court.root.rotation.y = prop.rotation;
      const point = game.rally ? pingpongDisplayPosition(game.shuttle, nowMs) : game.shuttle.position;
      court.ball.position.set(point.x, point.y, point.z);
      const aboveTable = Math.abs(point.x) <= PINGPONG_TABLE_WIDTH_M / 2 && Math.abs(point.z) <= PINGPONG_TABLE_DEPTH_M / 2;
      court.shadow.position.set(point.x, aboveTable ? PINGPONG_TABLE_HEIGHT_M + 0.025 : FLOOR_LIFT_M, point.z);
      const bounce = game.rally && pingpongBouncePosition(game.shuttle);
      court.bounce.visible = Boolean(bounce); if (bounce) court.bounce.position.set(bounce.x, bounce.y, bounce.z);
      court.trail.visible = game.rally;
      const velocity = game.shuttle.velocity, speed = Math.max(1, Math.hypot(velocity.x, velocity.y, velocity.z));
      court.trail.children.forEach((dot, i) => { const t = (i + 1) * TRAIL_STEP_M / speed; dot.position.set(point.x - velocity.x * t, point.y - velocity.y * t, point.z - velocity.z * t); });
      for (const [id, marker] of court.markers) { if (!state.players.some(p => p.sessionId === id)) { marker.removeFromParent(); court.markers.delete(id); } else marker.visible = false; }
      for (const player of state.players) {
        const position = people.get(player.sessionId); if (!position) continue;
        let marker = court.markers.get(player.sessionId);
        if (!marker) { marker = new THREE.Mesh(this.ring, player.team === "orange" ? this.orange : this.blue); marker.rotation.x = -Math.PI / 2; court.root.add(marker); court.markers.set(player.sessionId, marker); }
        const dx = position.x - prop.x, dz = position.z - prop.z, c = Math.cos(prop.rotation), s = Math.sin(prop.rotation);
        marker.position.set(dx * c - dz * s, FLOOR_LIFT_M, dx * s + dz * c); marker.visible = true;
      }
    }
    for (const [id, court] of this.courts) if (!live.has(id)) { court.root.removeFromParent(); this.courts.delete(id); }
  }
  targetPosition(id: string) { return this.courts.get(id)?.ball.getWorldPosition(new THREE.Vector3()); }
  dispose() { for (const court of this.courts.values()) court.root.removeFromParent(); this.courts.clear(); for (const resource of [this.sphere, this.circle, this.ring, this.bounceRing, this.white, this.gold, this.shade, this.blue, this.orange]) resource.dispose(); }
}
