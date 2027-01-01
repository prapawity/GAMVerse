import * as THREE from "three";
import type { ActivitySnapshot } from "@gammyverse/shared";
import { footballPose } from "./footballVisual";
type Rig = {
    sessionId: string;
    leg?: THREE.Object3D;
    shin?: THREE.Object3D;
    other?: THREE.Object3D;
    bases: THREE.Quaternion[];
    applied: boolean;
};
/** Restores locomotion before layering a kick or dribble tap. */
export class FootballAvatars {
    private rigs = new Map<THREE.Object3D, Rig>();
    private snapshots?: readonly ActivitySnapshot[];
    begin(model: THREE.Object3D | undefined) {
        const rig = model && this.rigs.get(model);
        if (!rig?.applied)
            return;
        [rig.leg, rig.shin, rig.other].forEach((joint, i) => joint?.quaternion.copy(rig.bases[i]));
        rig.applied = false;
    }
    apply(model: THREE.Object3D | undefined, states: readonly ActivitySnapshot[], id: string, nowMs: number) {
        if (!model)
            return;
        if (states !== this.snapshots) {
            this.snapshots = states;
            const players = new Set(states.filter(state => state.football).flatMap(state => state.players.map(player => player.sessionId)));
            for (const [key, rig] of this.rigs) if (!players.has(rig.sessionId)) {
                this.begin(key);
                this.rigs.delete(key);
            }
        }
        const game = states.find(s => s.football && s.players.some(p => p.sessionId === id))?.football;
        if (!game)
            return;
        const pose = footballPose(game, id, nowMs);
        if (!pose.active && !pose.dribble)
            return;
        let rig = this.rigs.get(model);
        if (!rig) {
            rig = { sessionId: id, leg: model.getObjectByName("legR"), shin: model.getObjectByName("shinR"), other: model.getObjectByName("legL"), bases: [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()], applied: false };
            this.rigs.set(model, rig);
        }
        [rig.leg, rig.shin, rig.other].forEach((joint, i) => { if (joint)
            rig.bases[i].copy(joint.quaternion); });
        if (rig.leg)
            rig.leg.rotation.x += pose.rightLegRad;
        if (rig.shin)
            rig.shin.rotation.x += pose.shinRad;
        if (rig.other)
            rig.other.rotation.x += pose.leftLegRad;
        rig.applied = true;
    }
    dispose() {
        for (const model of this.rigs.keys())
            this.begin(model);
        this.rigs.clear();
    }
}
