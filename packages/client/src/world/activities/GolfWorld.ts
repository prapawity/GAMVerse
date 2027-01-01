import * as THREE from "three";
import { GOLF_CUP, GOLF_CUP_RADIUS_M, GOLF_SURFACE_Y_M, golfMoving, type ActivitySnapshot, type RoomLayoutProp } from "@gammyverse/shared";
import { golfAimPoints, golfDisplayPosition, type GolfAim } from "./golfVisual";
const BALL_RADIUS_M = .12, GUIDE_DOTS = 18, CUP_RADIUS_M = GOLF_CUP_RADIUS_M, CUP_SURFACE_Y_M = GOLF_SURFACE_Y_M;
type Course = {
  root: THREE.Group;
  balls: Map<string, THREE.Mesh>;
  guide: THREE.Group;
  cup: THREE.Mesh;
};
/** Puts only authoritative balls on the course; aim dots are local visual intent. */
export class GolfWorld {
  private courses = new Map<string, Course>();
  private ballShape = new THREE.SphereGeometry(BALL_RADIUS_M, 16, 10);
  private dotShape = new THREE.SphereGeometry(.045, 6, 4);
  private cupShape = new THREE.RingGeometry(CUP_RADIUS_M, CUP_RADIUS_M + .05, 32);
  private white = new THREE.MeshBasicMaterial({ color: '#fffce6' });
  private gold = new THREE.MeshBasicMaterial({ color: '#ffd348' });
  private dark = new THREE.MeshBasicMaterial({ color: '#142c37' });
  private localId: string | null = null;
  constructor(private scene: THREE.Scene) { }
  frame(props: readonly RoomLayoutProp[], states: readonly ActivitySnapshot[], nowMs: number, offsetX: number, offsetZ: number, heightAt: (x: number, z: number) => number, sessionId: string | null, aim: GolfAim | null = null) {
    this.localId = sessionId;
    const live = new Set<string>();
    for (const state of states) {
      const game = state.golf, prop = game && props.find(p => p.id === state.propId);
      if (!game || !prop)
        continue;
      live.add(prop.id);
      let course = this.courses.get(prop.id);
      if (!course) {
        const root = new THREE.Group(), guide = new THREE.Group(), cup = new THREE.Mesh(this.cupShape, this.dark);
        cup.rotation.x = -Math.PI / 2;
        cup.position.set(GOLF_CUP.x, CUP_SURFACE_Y_M, GOLF_CUP.z);
        cup.name = 'activity-golf-cup';
        for (let i = 0; i < GUIDE_DOTS; i++)
          guide.add(new THREE.Mesh(this.dotShape, this.gold));
        root.add(cup, guide);
        this.scene.add(root);
        course = { root, balls: new Map(), guide, cup };
        this.courses.set(prop.id, course);
      }
      course.root.position.set(prop.x + offsetX, heightAt(prop.x, prop.z), prop.z + offsetZ);
      course.root.rotation.y = prop.rotation;
      for (const [id, ball] of Object.entries(game.balls)) {
        let mesh = course.balls.get(id);
        if (!mesh) {
          mesh = new THREE.Mesh(this.ballShape, id === sessionId ? this.white : this.gold);
          mesh.name = 'activity-golf-ball-' + id;
          mesh.renderOrder = id === sessionId ? 2 : 1;
          course.root.add(mesh);
          course.balls.set(id, mesh);
        }
        const p = golfDisplayPosition(ball, nowMs);
        mesh.position.set(p.x, p.y, p.z);
        mesh.visible = !ball.holed;
      }
      for (const [id, mesh] of course.balls)
        if (!game.balls[id]) {
          mesh.removeFromParent();
          course.balls.delete(id);
        }
      const ball = sessionId ? game.balls[sessionId] : undefined;
      course.guide.visible = !!(ball && !ball.holed && !golfMoving(ball) && aim?.propId === prop.id);
      if (ball && aim && course.guide.visible) {
        const [start, end] = golfAimPoints(ball.position, aim.yawRad, aim.power);
        course.guide.children.forEach((dot, i) => { const t = (i + 1) / GUIDE_DOTS; dot.position.set(THREE.MathUtils.lerp(start.x, end.x, t), end.y, THREE.MathUtils.lerp(start.z, end.z, t)); });
      }
    }
    for (const [id, course] of this.courses)
      if (!live.has(id)) {
        course.root.removeFromParent();
        this.courses.delete(id);
      }
  }
  targetPosition(propId: string) { const course = this.courses.get(propId), ball = this.localId && course?.balls.get(this.localId); return ball && ball.visible ? ball.getWorldPosition(new THREE.Vector3()) : undefined; }
  dispose() {
    for (const c of this.courses.values()) c.root.removeFromParent();
    this.courses.clear();
    for (const resource of [this.ballShape, this.dotShape, this.cupShape, this.white, this.gold, this.dark]) resource.dispose();
  }
}
