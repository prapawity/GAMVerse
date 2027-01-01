import * as THREE from "three";

const PIECE_BASE_RADIUS_M = 0.055;

/** Small Staunton-like silhouettes with contrasting collars and recognisable crowns. */
export class ChessPieces {
  private readonly white = new THREE.MeshLambertMaterial({ color: "#fff6db" });
  private readonly black = new THREE.MeshLambertMaterial({ color: "#213143" });
  private readonly whiteAccent = new THREE.MeshLambertMaterial({ color: "#ae7f39" });
  private readonly blackAccent = new THREE.MeshLambertMaterial({ color: "#b8d7df" });
  private readonly dark = new THREE.MeshBasicMaterial({ color: "#172634" });
  private readonly cylinder = new THREE.CylinderGeometry(1, 1, 1, 16);
  private readonly sphere = new THREE.SphereGeometry(1, 12, 8);
  private readonly cone = new THREE.ConeGeometry(1, 1, 12);
  private readonly box = new THREE.BoxGeometry(1, 1, 1);

  make(piece: string, square: string): THREE.Group {
    const root = new THREE.Group(),
      kind = piece.toLowerCase();
    root.name = `chess-piece-${square}`;
    root.userData.chessSquare = square;
    const white = piece === piece.toUpperCase(),
      main = white ? this.white : this.black,
      accent = white ? this.whiteAccent : this.blackAccent;
    const add = (
      shape: THREE.BufferGeometry,
      material: THREE.Material,
      x: number,
      y: number,
      z: number,
      sx: number,
      sy: number,
      sz: number,
    ) => {
      const mesh = new THREE.Mesh(shape, material);
      mesh.position.set(x, y, z);
      mesh.scale.set(sx, sy, sz);
      root.add(mesh);
      return mesh;
    };
    add(this.cylinder, main, 0, 0.014, 0, PIECE_BASE_RADIUS_M, 0.028, PIECE_BASE_RADIUS_M);
    add(this.cylinder, accent, 0, 0.032, 0, 0.049, 0.008, 0.049);
    const height = kind === "p" ? 0.065 : 0.095;
    const stem = add(this.cone, main, 0, 0.041 + height / 2, 0, 0.042, height, 0.042);
    stem.rotation.z = Math.PI;
    add(this.cylinder, accent, 0, 0.043 + height, 0, 0.035, 0.008, 0.035);
    if (kind === "p") add(this.sphere, main, 0, 0.139, 0, 0.034, 0.034, 0.034);
    if (kind === "r") {
      add(this.cylinder, main, 0, 0.16, 0, 0.046, 0.045, 0.046);
      for (const [x, z] of [
        [-0.034, 0],
        [0.034, 0],
        [0, -0.034],
        [0, 0.034],
      ])
        add(this.box, main, x!, 0.191, z!, 0.025, 0.027, 0.025);
    }
    if (kind === "n") {
      const neck = add(this.box, main, 0, 0.157, 0, 0.05, 0.065, 0.04);
      neck.rotation.z = -0.23;
      add(this.box, main, 0.016, 0.192, 0, 0.074, 0.038, 0.041);
      add(this.cone, main, -0.006, 0.224, 0, 0.015, 0.033, 0.016);
      add(this.sphere, this.dark, 0.031, 0.2, 0.022, 0.005, 0.005, 0.005);
      add(this.sphere, accent, 0.031, 0.2, -0.022, 0.005, 0.005, 0.005);
      root.rotation.y = white ? -Math.PI / 2 : Math.PI / 2;
    }
    if (kind === "b") {
      add(this.sphere, main, 0, 0.17, 0, 0.033, 0.049, 0.033);
      const slit = add(this.box, accent, 0.01, 0.185, 0.028, 0.008, 0.054, 0.009);
      slit.rotation.z = -0.52;
      add(this.sphere, main, 0, 0.226, 0, 0.012, 0.012, 0.012);
    }
    if (kind === "q") {
      add(this.cylinder, main, 0, 0.163, 0, 0.043, 0.04, 0.043);
      for (let i = 0; i < 5; i++) {
        const angle = (i * Math.PI * 2) / 5;
        add(this.cone, main, Math.sin(angle) * 0.032, 0.2, Math.cos(angle) * 0.032, 0.012, 0.05, 0.012);
      }
      add(this.sphere, accent, 0, 0.214, 0, 0.017, 0.017, 0.017);
    }
    if (kind === "k") {
      add(this.sphere, main, 0, 0.166, 0, 0.035, 0.032, 0.035);
      add(this.box, accent, 0, 0.222, 0, 0.014, 0.07, 0.019);
      add(this.box, accent, 0, 0.231, 0, 0.055, 0.014, 0.019);
    }
    return root;
  }
  dispose() {
    for (const resource of [
      this.white,
      this.black,
      this.whiteAccent,
      this.blackAccent,
      this.dark,
      this.cylinder,
      this.sphere,
      this.cone,
      this.box,
    ])
      resource.dispose();
  }
}
