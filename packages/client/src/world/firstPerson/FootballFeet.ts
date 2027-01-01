import * as THREE from "three";
import type { ActivitySnapshot } from "@gammyverse/shared";
import { FootballBallArt } from "../activities/footballBall";
import { footballPose } from "../activities/footballVisual";
const FOOT_WIDTH_M = 0.13, FOOT_HEIGHT_M = 0.09, FOOT_LENGTH_M = 0.3;
const OWN_BALL_RADIUS_M = 0.105;
const FOOT_Y_M = -0.44, FOOT_Z_M = -0.88;
const BALL_Y_M = -0.42, BALL_Z_M = -1.1;
const BALL_ROLL_MS_PER_RAD = 320;
const SOLE_THICKNESS_M = 0.025;
/** Near-camera feet show the same authoritative kick that other players see. */
export class FootballFeet {
    readonly root = new THREE.Group();
    private footShape = new THREE.BoxGeometry(FOOT_WIDTH_M, FOOT_HEIGHT_M, FOOT_LENGTH_M);
    private soleShape = new THREE.BoxGeometry(FOOT_WIDTH_M, SOLE_THICKNESS_M, FOOT_LENGTH_M);
    private ballArt = new FootballBallArt(OWN_BALL_RADIUS_M);
    private boot = new THREE.MeshLambertMaterial({ color: "#243a4d" });
    private sole = new THREE.MeshBasicMaterial({ color: "#f4f4dc" });
    private left = new THREE.Group();
    private right = new THREE.Group();
    private ball = this.ballArt.root;
    constructor() {
        this.root.name = "first-person-football-feet";
        for (const foot of [this.left, this.right]) {
            foot.add(new THREE.Mesh(this.footShape, this.boot));
            const sole = new THREE.Mesh(this.soleShape, this.sole);
            sole.position.y = -FOOT_HEIGHT_M / 2;
            foot.add(sole);
        }
        this.root.add(this.left, this.right, this.ball);
        this.root.visible = false;
    }
    frame(state: ActivitySnapshot | undefined, id: string | null, nowMs: number, visible: boolean) {
        const game = state?.football;
        this.root.visible = !!(visible && game && id);
        if (!game || !id || !this.root.visible)
            return;
        const pose = footballPose(game, id, nowMs);
        this.left.position.set(-0.18, FOOT_Y_M, FOOT_Z_M + pose.leftLegRad * 0.2);
        this.right.position.set(0.18, FOOT_Y_M + pose.reachM * 0.4, FOOT_Z_M - pose.reachM);
        this.left.rotation.x = pose.leftLegRad;
        this.right.rotation.x = pose.rightLegRad * 0.6;
        this.ball.visible = game.ball.ownerSessionId === id;
        this.ball.position.set(0, BALL_Y_M, BALL_Z_M);
        this.ball.rotation.x = nowMs / BALL_ROLL_MS_PER_RAD;
    }
    dispose() {
        this.root.removeFromParent();
        this.ballArt.dispose();
        for (const resource of [this.footShape, this.soleShape,  this.boot, this.sole])
            resource.dispose();
    }
}
