import * as THREE from "three";
import type { SportsHandPose } from "./sportsHandPose";
import { createGolfPutter } from "../activities/golfPutter";
import { createTablePaddle } from "../activities/tablePaddle";

const BALL_RADIUS_M = 0.15, RACKET_HEAD_RADIUS_M = 0.22, RACKET_HANDLE_LENGTH_M = 0.3;
const RACKET_SCALE = 0.68;
/** Near-camera equipment uses the same palm mount as ordinary held things. */
export class SportsHands {
  readonly racket = new THREE.Group();
  readonly ball = new THREE.Group();
  readonly putter: THREE.Group;
  readonly paddle: THREE.Group;
  private resources: Array<THREE.BufferGeometry | THREE.Material> = [];
  constructor() {
    this.putter = createGolfPutter(color => { const m = new THREE.MeshBasicMaterial({ color }); this.resources.push(m); return m; }, g => { this.resources.push(g); return g; });
    this.putter.name = "first-person-golf-putter";
    this.paddle = createTablePaddle(color => { const material = new THREE.MeshBasicMaterial({ color }); this.resources.push(material); return material; }, geometry => { this.resources.push(geometry); return geometry; });
    this.paddle.name = "first-person-pingpong-paddle";
    this.racket.name = "first-person-badminton-racket"; this.ball.name = "first-person-basketball";
    this.racket.scale.setScalar(RACKET_SCALE);
    const green = new THREE.MeshBasicMaterial({ color: "#c8ef64" }), white = new THREE.MeshBasicMaterial({ color: "#fffce7", wireframe: true, side: THREE.DoubleSide });
    const orange = new THREE.MeshBasicMaterial({ color: "#ed842b" }), dark = new THREE.MeshBasicMaterial({ color: "#422614" });
    const head = new THREE.TorusGeometry(RACKET_HEAD_RADIUS_M, .018, 6, 24), handle = new THREE.CylinderGeometry(.02, .02, RACKET_HANDLE_LENGTH_M, 8), strings = new THREE.CircleGeometry(RACKET_HEAD_RADIUS_M - .015, 12);
    const rim = new THREE.Mesh(head, green), net = new THREE.Mesh(strings, white), grip = new THREE.Mesh(handle, green);
    rim.position.y = net.position.y = .43; grip.position.y = .15; this.racket.add(rim, net, grip);
    const sphere = new THREE.SphereGeometry(BALL_RADIUS_M, 20, 14), seam = new THREE.TorusGeometry(BALL_RADIUS_M + .002, .008, 4, 32);
    this.ball.add(new THREE.Mesh(sphere, orange));
    for (const turn of [0, Math.PI / 2]) { const ring = new THREE.Mesh(seam, dark); ring.rotation.y = turn; this.ball.add(ring); }
    this.ball.position.y = BALL_RADIUS_M;
    this.resources.push(green, white, orange, dark, head, handle, strings, sphere, seam);
  }
  equipment(pose: SportsHandPose): THREE.Object3D | null {
    this.racket.rotation.set(pose.swingRad, 0, -.25);
    this.putter.rotation.set(-1.15 + pose.swingRad * .35, 0, -.1);
    this.putter.position.y = .18;
    this.paddle.rotation.set(pose.swingRad, 0, -.25);
    this.ball.position.x = pose.hands.left.y === pose.hands.right.y ? pose.hands.right.x : 0;
    return pose.equipment === "putter" ? this.putter : pose.equipment === "paddle" ? this.paddle : pose.equipment === "racket" ? this.racket : pose.equipment === "ball" ? this.ball : null;
  }
  dispose() { this.putter.removeFromParent(); this.racket.removeFromParent(); this.paddle.removeFromParent(); this.ball.removeFromParent(); for (const resource of this.resources) resource.dispose(); }
}
