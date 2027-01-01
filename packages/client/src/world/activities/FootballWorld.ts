import * as THREE from "three";
import { FOOTBALL_BALL_RADIUS_M, type ActivitySnapshot, type RoomLayoutProp } from "@gammyverse/shared";
import { FootballBallArt } from "./footballBall";
import { footballDisplayPosition } from "./footballVisual";
const MARKER_INNER_M = 0.37, MARKER_OUTER_M = 0.46;
const GROUND_LIFT_M = 0.09;
const OWNER_ARROW_HEIGHT_M = 2.1, FREE_ARROW_HEIGHT_M = 1.05;
type Pitch = {
    root: THREE.Group;
    ball: THREE.Group;
    markers: Map<string, THREE.Mesh>;
    possession: THREE.Mesh;
};
type Person = {
    x: number;
    z: number;
};
/** A rendered football remains in world space in first and third person. */
export class FootballWorld {
    private pitches = new Map<string, Pitch>();
    private ballArt = new FootballBallArt(FOOTBALL_BALL_RADIUS_M);
    private ring = new THREE.RingGeometry(MARKER_INNER_M, MARKER_OUTER_M, 24);
    private arrowShape = new THREE.ConeGeometry(.16, .3, 3);
    private localRing = new THREE.RingGeometry(.5, .55, 24);
    private gold = new THREE.MeshBasicMaterial({ color: "#ffda50" });
    private white = new THREE.MeshBasicMaterial({ color: "#fffdef" });
    private blue = new THREE.MeshBasicMaterial({ color: "#387dff" });
    private orange = new THREE.MeshBasicMaterial({ color: "#ff923d" });
    constructor(private scene: THREE.Scene) { }
    frame(props: readonly RoomLayoutProp[], states: readonly ActivitySnapshot[], nowMs: number, offsetX: number, offsetZ: number, heightAt: (x: number, z: number) => number, people: ReadonlyMap<string, Person> = new Map(), localId: string | null = null, firstPerson = false) {
        const live = new Set<string>();
        for (const state of states) {
            const game = state.football, prop = game && props.find(p => p.id === state.propId);
            if (!game || !prop)
                continue;
            live.add(prop.id);
            let pitch = this.pitches.get(prop.id);
            if (!pitch) {
                const root = new THREE.Group(), ball = this.ballArt.root.clone();
                ball.name = "activity-football-ball";
                root.add(ball);
                const possession = new THREE.Mesh(this.arrowShape, this.gold);
                possession.rotation.z = Math.PI;
                possession.name = "activity-football-possession";
                root.add(possession);
                pitch = { root, ball, markers: new Map(), possession };
                this.pitches.set(prop.id, pitch);
                this.scene.add(root);
            }
            pitch.root.position.set(prop.x + offsetX, heightAt(prop.x, prop.z), prop.z + offsetZ);
            pitch.root.rotation.y = prop.rotation;
            const position = footballDisplayPosition(game.ball, nowMs);
            pitch.ball.position.set(position.x, position.y, position.z);
            pitch.ball.visible = !(firstPerson && localId && game.ball.ownerSessionId === localId);
            pitch.ball.rotation.x = position.z / FOOTBALL_BALL_RADIUS_M;
            pitch.ball.rotation.z = -position.x / FOOTBALL_BALL_RADIUS_M;
            const owner = game.ball.ownerSessionId && people.get(game.ball.ownerSessionId);
            pitch.possession.visible = !(firstPerson && game.ball.ownerSessionId === localId);
            if (owner) {
                const dx = owner.x - prop.x, dz = owner.z - prop.z, c = Math.cos(prop.rotation), s = Math.sin(prop.rotation);
                pitch.possession.position.set(c * dx - s * dz, OWNER_ARROW_HEIGHT_M, s * dx + c * dz);
            }
            else
                pitch.possession.position.set(position.x, FREE_ARROW_HEIGHT_M, position.z);
            for (const player of state.players) {
                const person = people.get(player.sessionId);
                let marker = pitch.markers.get(player.sessionId);
                if (!marker) {
                    marker = new THREE.Mesh(this.ring, player.team === "orange" ? this.orange : this.blue);
                    marker.name = "activity-football-team-" + player.sessionId;
                    marker.rotation.x = -Math.PI / 2;
                    pitch.markers.set(player.sessionId, marker);
                    pitch.root.add(marker);
                }
                if (player.sessionId === localId && !marker.getObjectByName("activity-football-you")) {
                    const you = new THREE.Mesh(this.localRing, this.white);
                    you.name = "activity-football-you";
                    you.position.z = .005;
                    marker.add(you);
                }
                marker.visible = !!person;
                if (person) {
                    const dx = person.x - prop.x, dz = person.z - prop.z, c = Math.cos(prop.rotation), s = Math.sin(prop.rotation);
                    marker.position.set(c * dx - s * dz, GROUND_LIFT_M, s * dx + c * dz);
                }
            }
            for (const [id, marker] of pitch.markers)
                if (!state.players.some(p => p.sessionId === id)) {
                    marker.removeFromParent();
                    pitch.markers.delete(id);
                }
        }
        for (const [id, pitch] of this.pitches)
            if (!live.has(id)) {
                pitch.root.removeFromParent();
                this.pitches.delete(id);
            }
    }
    targetPosition(propId: string) {
        const pitch = this.pitches.get(propId);
        return pitch?.ball.visible ? pitch.ball.getWorldPosition(new THREE.Vector3()) : undefined;
    }
    dispose() {
        for (const pitch of this.pitches.values())
            pitch.root.removeFromParent();
        this.pitches.clear();
        this.ballArt.dispose();
        for (const resource of [this.ring, this.arrowShape, this.localRing, this.gold, this.white, this.blue, this.orange])
            resource.dispose();
    }
}
