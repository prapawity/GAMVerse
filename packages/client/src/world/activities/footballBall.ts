import * as THREE from "three";
const PATCH_RADIUS_RATIO = 0.34;
const PATCH_LIFT_RATIO = 1.003;
const PENTAGON_SIDES = 5;
const PATCH_SUBDIVISIONS = 2;
/** Twelve curved dark pentagons sit flush with the white leather sphere. */
export class FootballBallArt {
    readonly root = new THREE.Group();
    private sphere: THREE.SphereGeometry;
    private patches = new THREE.BufferGeometry();
    private white = new THREE.MeshLambertMaterial({ color: "#fffdef" });
    private dark = new THREE.MeshBasicMaterial({ color: "#182832" });
    constructor(radiusM: number) {
        this.sphere = new THREE.SphereGeometry(radiusM, 24, 16);
        const golden = (1 + Math.sqrt(5)) / 2, positions: number[] = [];
        const directions: THREE.Vector3[] = [];
        for (const a of [-1, 1])
            for (const b of [-golden, golden]) {
                directions.push(new THREE.Vector3(0, a, b), new THREE.Vector3(a, b, 0), new THREE.Vector3(b, 0, a));
            }
        for (const normal of directions) {
            normal.normalize();
            const axis = Math.abs(normal.y) < .9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
            const tangent = new THREE.Vector3().crossVectors(normal, axis).normalize(), bitangent = new THREE.Vector3().crossVectors(normal, tangent);
            const center = normal.clone().multiplyScalar(radiusM * PATCH_LIFT_RATIO);
            const rim = Array.from({ length: PENTAGON_SIDES }, (_, i) => {
                const angle = i / PENTAGON_SIDES * Math.PI * 2;
                return normal.clone().addScaledVector(tangent, Math.cos(angle) * PATCH_RADIUS_RATIO).addScaledVector(bitangent, Math.sin(angle) * PATCH_RADIUS_RATIO).normalize().multiplyScalar(radiusM * PATCH_LIFT_RATIO);
            });
            const triangle = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, depth: number) => {
                if (depth === 0) { positions.push(...a.toArray(), ...b.toArray(), ...c.toArray()); return; }
                const midpoint = (u: THREE.Vector3, v: THREE.Vector3) => u.clone().add(v).normalize().multiplyScalar(radiusM * PATCH_LIFT_RATIO);
                const ab = midpoint(a, b), bc = midpoint(b, c), ca = midpoint(c, a);
                triangle(a, ab, ca, depth - 1); triangle(ab, b, bc, depth - 1);
                triangle(ca, bc, c, depth - 1); triangle(ab, bc, ca, depth - 1);
            };
            for (let i = 0; i < PENTAGON_SIDES; i++)
                triangle(center, rim[i], rim[(i + 1) % PENTAGON_SIDES], PATCH_SUBDIVISIONS);
        }
        this.patches.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
        this.patches.computeVertexNormals();
        this.root.add(new THREE.Mesh(this.sphere, this.white), new THREE.Mesh(this.patches, this.dark));
    }
    dispose() { this.root.removeFromParent(); for (const resource of [this.sphere, this.patches, this.white, this.dark])
        resource.dispose(); }
}
