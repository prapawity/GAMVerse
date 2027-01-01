/** Time in seconds. Pitch negative lifts arms forward, -1.57 horizontal, -3 overhead.
 * Yaw positive faces right (+x). Positions in metres, +z forward, +y up. */
export type Pose = readonly [time: number, armR: number, armL: number, pitch: number, yaw: number, legR: number, legL: number, lift: number, advance: number, armRYaw?: number, armLYaw?: number, roll?: number];
export type Form = "ball" | "vortex" | "flame" | "bolt" | "beam" | "ring" | "wave" | "slash" | "blade" | "claws" | "burst" | "smoke" | "ice" | "petals" | "shield" | "web" | "shadow" | "arrows" | "fist" | "wings" | "wall" | "chain" | "stars" | "dragon";
/** Base form fits ~1m diameter, beam/bolt/chain/arrows extend from origin 1m forward; blade extends 1m up.
 * Scale is uniform unless sy, sz given. Rotation in radians. Use scale 0 at first/last keys. */
export type Cue = readonly [time: number, x: number, y: number, z: number, scale: number, pitch?: number, yaw?: number, roll?: number, sy?: number, sz?: number];
export type Layer = readonly [form: Form, colour: string, accent: string, ...keys: Cue[]];
export type Sequence = { poses: readonly Pose[]; layers: readonly [Layer, Layer, Layer] };
