/** Lighting, tech, decor, sports and games, and sci-fi families. */
import { VOXEL_ANIM as A, voxelNoise as n } from "./voxelGrid.js";
import { DARK, FABRICS, METALS, SCREEN, SCREEN_LIGHT, WARM_LIGHT, WOODS, fabric, grain, legs, pick, variants, type Palette } from "./kit.js";
import type { VoxelPropDef } from "./voxelPropTypes.js";

const NEON: readonly Palette[] = [
  { id: "cyan", name: "cyan", main: "#5fe3ff", dark: "#2b2f36", light: "#bdf4ff", accent: "#ff5fa2" },
  { id: "magenta", name: "magenta", main: "#ff5fa2", dark: "#2b2f36", light: "#ffc1dc", accent: "#5fe3ff" },
  { id: "lime", name: "lime", main: "#a6ff5f", dark: "#2b2f36", light: "#e0ffc1", accent: "#ffd35f" },
  { id: "amber", name: "amber", main: "#ffbf4f", dark: "#2b2f36", light: "#ffe4b0", accent: "#5fe3ff" },
  { id: "violet", name: "violet", main: "#b28bff", dark: "#2b2f36", light: "#e1d3ff", accent: "#5fe3ff" },
];

const lamps = variants("lamp", "Lamp", "Lighting",
  [{ id: "floor", name: "floor" }, { id: "arc", name: "arc floor" }, { id: "table", name: "table" }, { id: "lantern", name: "lantern" }, { id: "pendant", name: "pendant" }],
  [...METALS.slice(0, 3), ...WOODS.slice(0, 3)], (shape, p) => {
    const size: Record<string, [number, number, number]> = { floor: [10, 29, 10], arc: [20, 32, 10], table: [8, 10, 8], lantern: [8, 12, 8], pendant: [10, 40, 10] };
    return { size: size[shape.id]!, collision: shape.id !== "pendant", small: shape.id === "table", build: (g) => {
      if (shape.id === "floor") g.box(2, 0, 2, 8, 1, 8, p.dark).box(4, 1, 4, 6, 22, 6, p.main).box(1, 22, 1, 9, 29, 9, (_x, y) => (y === 22 || y === 28 ? "#f0d9a8" : WARM_LIGHT), A.glow).clear(2, 22, 2, 8, 23, 8);
      if (shape.id === "arc") { g.box(0, 0, 3, 6, 2, 7, p.dark).box(2, 2, 4, 4, 28, 6, p.main); for (let i = 0; i < 12; i += 1) g.box(3 + i, 28 + Math.round(Math.sin(i / 4) * 3), 4, 4 + i, 30 + Math.round(Math.sin(i / 4) * 3), 6, p.main); g.blob(16, 25, 5, 4, 3, 4, WARM_LIGHT, A.glow).clear(12, 22, 1, 20, 25, 9); }
      if (shape.id === "table") g.cylinder(4, 0, 4, 3, 1, p.dark).box(3, 1, 3, 5, 5, 5, p.main).box(1, 5, 1, 7, 10, 7, WARM_LIGHT, A.glow).clear(2, 5, 2, 6, 6, 6);
      if (shape.id === "lantern") g.box(1, 0, 1, 7, 1, 7, p.dark).box(1, 9, 1, 7, 10, 7, p.dark).box(3, 10, 3, 5, 12, 5, p.dark).box(1, 1, 1, 7, 9, 7, (x, _y, z) => ((x === 1 || x === 6) && (z === 1 || z === 6) ? p.dark : "#ffd77a"), A.glow);
      if (shape.id === "pendant") g.box(4, 20, 4, 6, 40, 6, DARK).blob(5, 17, 5, 5, 4, 5, p.main).box(2, 13, 2, 8, 15, 8, WARM_LIGHT, A.glow);
    } };
  });

/** Inside the classic heart curve (x² + y² − 1)³ − x²y³ ≤ 0. */
const heart = (x: number, y: number) => (x * x + y * y - 1) ** 3 - x * x * y * y * y <= 0;

const neonSigns = variants("neon-sign", "Neon sign", "Lighting", [{ id: "heart", name: "heart" }, { id: "star", name: "star" }, { id: "open", name: "OPEN bars" }, { id: "wave", name: "wave" }], NEON,
  (shape, p) => ({ size: [16, 16, 2], collision: false, wallMounted: true, build: (g) => {
    g.box(0, 0, 0, 16, 16, 1, "#1e2128");
    g.box(1, 1, 1, 15, 15, 2, (x, y) => {
      const u = (x - 7.5) / 7, v = (y - 7.5) / 7;
      const on = shape.id === "heart" ? heart(u * 1.15, v * 1.15 - 0.1) && !heart(u * 1.7, v * 1.7 - 0.15)
        : shape.id === "star" ? Math.abs(Math.abs(u) + Math.abs(v) * 0.6 - 0.7) < 0.12 || Math.abs(Math.abs(v) + Math.abs(u) * 0.6 - 0.7) < 0.12
          : shape.id === "open" ? (y === 4 || y === 11) && x > 2 && x < 13 || (x === 3 || x === 12) && y > 3 && y < 12
            : Math.abs(v - Math.sin(u * 4) * 0.4) < 0.14;
      return on ? p.main : null;
    }, A.glow);
  } }));

const screens = variants("screen", "Screen", "Tech",
  [{ id: "tv-wall", name: "wall TV" }, { id: "server", name: "server rack" }, { id: "arcade", name: "arcade cabinet" }, { id: "kiosk", name: "info kiosk" }, { id: "projector", name: "projector screen" }],
  METALS.slice(0, 5), (shape, p) => {
    const size: Record<string, [number, number, number]> = { "tv-wall": [28, 18, 2], server: [10, 32, 12], arcade: [12, 28, 12], kiosk: [10, 26, 8], projector: [32, 30, 4] };
    return { size: size[shape.id]!, collision: shape.id !== "tv-wall", build: (g) => {
      if (shape.id === "tv-wall") g.box(0, 0, 0, 28, 18, 1, DARK).box(1, 1, 1, 27, 17, 2, (x, y) => (n(x, y, 3) > 0.93 ? SCREEN_LIGHT : y > 9 ? SCREEN : "#3aa0d0"), A.glow);
      if (shape.id === "server") { g.box(0, 0, 0, 10, 32, 12, p.dark).box(1, 1, 12, 9, 31, 12, "#1e2128"); for (let y = 2; y < 30; y += 3) { g.box(1, y, 11, 9, y + 2, 12, p.main); g.set(2, y + 1, 12, pick(["#4aa36c", "#5fe3ff", "#ffbf4f"], 0, y, 0), A.blink); g.set(4, y + 1, 12, "#4aa36c", A.blink); } }
      if (shape.id === "arcade") { g.box(0, 0, 0, 12, 28, 10, p.main).box(0, 12, 10, 12, 14, 12, p.dark).box(1, 15, 9, 11, 24, 10, SCREEN, A.glow).box(0, 24, 9, 12, 28, 11, "#ff5fa2", A.glow); g.set(3, 14, 11, "#d94f4f").set(6, 14, 11, "#f2c14e").set(8, 14, 11, "#3f74c9"); }
      if (shape.id === "kiosk") g.box(2, 0, 2, 8, 14, 6, p.main).box(0, 14, 1, 10, 26, 5, p.dark).box(1, 15, 5, 9, 25, 5, (x, y) => (y === 22 && x < 7 ? SCREEN_LIGHT : SCREEN), A.glow);
      if (shape.id === "projector") g.box(1, 0, 1, 3, 30, 3, DARK).box(29, 0, 1, 31, 30, 3, DARK).box(0, 28, 1, 32, 30, 3, DARK).box(3, 8, 2, 29, 28, 3, (x, y) => (x > 6 && x < 26 && y > 11 && y < 25 ? (n(x >> 2, y >> 2, 1) > 0.5 ? "#f2c14e" : "#3f74c9") : "#f8f7f3"), A.glow);
    } };
  });

const gadgets = variants("gadget", "Gadget", "Tech", [{ id: "laptop", name: "laptop" }, { id: "tablet", name: "tablet" }, { id: "speaker", name: "speaker" }, { id: "phone-dock", name: "phone dock" }, { id: "game-console", name: "game console" }, { id: "robot", name: "toy robot" }],
  METALS, (shape, p) => ({ size: [10, 8, 8], collision: false, small: true, build: (g) => {
    if (shape.id === "laptop") g.box(0, 0, 2, 10, 1, 8, p.main).box(0, 1, 1, 10, 8, 2, p.main).box(1, 2, 2, 9, 7, 2, SCREEN, A.glow).box(1, 1, 4, 9, 1, 7, p.dark);
    if (shape.id === "tablet") g.box(2, 0, 2, 8, 1, 3, DARK).box(2, 0, 1, 8, 8, 2, p.dark).box(3, 1, 2, 7, 7, 2, SCREEN, A.glow);
    if (shape.id === "speaker") g.box(2, 0, 2, 8, 8, 7, p.main).cylinder(5, 4, 7, 2, 1, p.dark).box(4, 6, 7, 6, 7, 8, p.accent, A.blink);
    if (shape.id === "phone-dock") g.box(2, 0, 2, 8, 1, 6, p.main).box(3, 1, 3, 7, 7, 4, DARK).box(4, 2, 4, 6, 6, 4, SCREEN, A.glow);
    if (shape.id === "game-console") g.box(0, 0, 1, 10, 3, 7, p.main).box(1, 3, 2, 9, 4, 6, p.dark).set(8, 1, 7, p.accent, A.blink).box(2, 0, 7, 5, 1, 8, DARK);
    if (shape.id === "robot") g.box(3, 0, 3, 7, 4, 6, p.main).box(2, 4, 2, 8, 8, 6, p.light).set(4, 6, 6, SCREEN, A.blink).set(6, 6, 6, SCREEN, A.blink).box(4, 8, 4, 6, 8, 5, p.dark);
  } }));

const decorSmall = variants("decor", "Decoration", "Decor",
  [{ id: "vase", name: "vase" }, { id: "globe", name: "globe" }, { id: "trophy", name: "trophy" }, { id: "clock", name: "desk clock" }, { id: "candles", name: "candles" }, { id: "books", name: "book stack" }, { id: "plant-mini", name: "mini succulent" }, { id: "photo", name: "photo frame" }],
  [...FABRICS.slice(0, 6)], (shape, p) => ({ size: [8, 10, 8], collision: false, small: true, build: (g) => {
    if (shape.id === "vase") g.cylinder(4, 0, 4, 2.5, 6, p.main).cylinder(4, 6, 4, 1.5, 2, p.dark).box(3, 8, 3, 5, 10, 5, "#4aa84d", A.sway).set(4, 10, 4, p.accent);
    if (shape.id === "globe") g.box(3, 0, 3, 5, 2, 5, "#7a4c30").blob(4, 6, 4, 3.5, 3.5, 3.5, (x, y, z) => (n(x >> 1, y >> 1, z >> 1) > 0.55 ? "#4aa36c" : "#3f74c9"), A.spin);
    if (shape.id === "trophy") g.box(2, 0, 2, 6, 2, 6, DARK).box(3, 2, 3, 5, 4, 5, "#f2c14e").box(1, 4, 2, 7, 9, 6, "#f2c14e").clear(2, 6, 3, 6, 9, 5).box(0, 6, 3, 1, 8, 4, "#f2c14e").box(7, 6, 3, 8, 8, 4, "#f2c14e");
    if (shape.id === "clock") g.box(1, 0, 3, 7, 7, 5, p.main).box(2, 1, 5, 6, 6, 5, "#f8f7f3").set(4, 4, 5, DARK).set(4, 5, 5, DARK).set(5, 3, 5, DARK, A.blink);
    if (shape.id === "candles") for (const [x, z, h] of [[2, 2, 5], [5, 3, 7], [3, 5, 4]] as const) g.box(x, 0, z, x + 2, h, z + 2, "#f6f2ea").set(x, h, z, "#ffbf4f", A.glow);
    if (shape.id === "books") { g.box(1, 0, 1, 7, 2, 7, p.main).box(1, 2, 2, 7, 4, 7, p.dark).box(2, 4, 1, 7, 5, 6, p.accent).box(1, 0, 6, 7, 2, 7, "#f6f2ea"); }
    if (shape.id === "plant-mini") g.box(2, 0, 2, 6, 3, 6, p.main).box(2, 3, 2, 6, 5, 6, (x, y, z) => (n(x, y, z) > 0.3 ? "#6fbf73" : null));
    if (shape.id === "photo") g.box(1, 0, 3, 7, 8, 4, p.main).box(2, 1, 4, 6, 7, 4, (x, y) => (y < 3 ? "#4aa36c" : y < 5 ? "#8fd3f0" : x > 4 ? "#ffd35f" : "#8fd3f0"));
  } }));

const wallArt = variants("wall-art", "Wall art", "Decor", [{ id: "landscape", name: "landscape" }, { id: "abstract", name: "abstract" }, { id: "portrait", name: "portrait" }, { id: "poster", name: "poster" }], WOODS,
  (shape, p) => ({ size: [16, 12, 1], collision: false, wallMounted: true, build: (g) => {
    g.box(0, 0, 0, 16, 12, 1, p.dark).box(1, 1, 0, 15, 11, 1, (x, y) => {
      if (shape.id === "landscape") return y < 4 ? "#4aa36c" : y < 6 && Math.abs(x - 9) < 6 - y ? "#6b8f4a" : x > 11 && y > 8 ? "#ffd35f" : "#8fd3f0";
      if (shape.id === "abstract") return pick(["#d94f4f", "#f2c14e", "#3f74c9", "#f6f2ea"], x >> 2, y >> 2, 0);
      if (shape.id === "portrait") return (x - 8) ** 2 + (y - 7) ** 2 < 8 ? "#e8b48a" : y < 4 ? "#3f74c9" : "#c27bdc";
      return y > 8 ? "#d94f4f" : y > 5 ? "#f6f2ea" : "#2b2f36";
    });
  } }));

const statues = variants("statue", "Sculpture", "Decor", [{ id: "bust", name: "bust" }, { id: "orb", name: "orb" }, { id: "rings", name: "rings" }], [METALS[0]!, METALS[2]!, { id: "bronze", name: "bronze", main: "#b5803f", dark: "#8a5f2b", light: "#d2a060", accent: "#f2c14e" }],
  (shape, p) => ({ size: [12, 26, 12], collision: true, build: (g) => {
    g.box(1, 0, 1, 11, 12, 11, "#d6d2c8").box(0, 12, 0, 12, 13, 12, "#b9b4a8");
    if (shape.id === "bust") g.box(3, 13, 4, 9, 16, 8, p.main).blob(6, 20, 6, 3.5, 4.5, 3.5, p.main).set(5, 21, 9, p.dark).set(7, 21, 9, p.dark);
    if (shape.id === "orb") g.box(5, 13, 5, 7, 16, 7, p.dark).blob(6, 20, 6, 4.5, 4.5, 4.5, p.main, A.spin);
    if (shape.id === "rings") for (let i = 0; i < 3; i += 1) g.box(1 + i * 2, 13 + i * 4, 5, 11 - i * 2, 15 + i * 4, 7, p.main, A.spin);
  } }));

const sports = variants("game", "Games", "Games and sport",
  [{ id: "ping-pong", name: "ping-pong table" }, { id: "pool", name: "pool table" }, { id: "foosball", name: "foosball" }, { id: "hoop", name: "basketball hoop" }, { id: "treadmill", name: "treadmill" }, { id: "dumbbells", name: "dumbbell rack" }, { id: "yoga", name: "yoga mat" }, { id: "dartboard", name: "dartboard" }],
  [WOODS[0]!, WOODS[1]!, METALS[1]!], (shape, p) => {
    const size: Record<string, [number, number, number]> = { "ping-pong": [44, 13, 24], pool: [40, 14, 22], foosball: [24, 15, 14], hoop: [16, 50, 12], treadmill: [14, 22, 28], dumbbells: [24, 12, 8], yoga: [10, 1, 28], dartboard: [10, 10, 1] };
    return { size: size[shape.id]!, collision: shape.id !== "yoga" && shape.id !== "dartboard", ...(shape.id === "dartboard" ? { wallMounted: true } : {}), build: (g) => {
      if (shape.id === "ping-pong") { legs(g, 2, 2, 42, 22, 12, p.dark); g.box(0, 12, 0, 44, 13, 24, (x, _y, z) => (x === 21 || x === 22 ? "#f6f2ea" : z === 0 || z === 23 || x === 0 || x === 43 ? "#f6f2ea" : "#2f6fb0")).box(21, 13, 0, 23, 15, 24, "#f6f2ea"); }
      if (shape.id === "pool") { legs(g, 1, 1, 39, 21, 9, p.dark, 3); g.box(0, 9, 0, 40, 13, 22, grain(p)).box(2, 13, 2, 38, 13, 20, "#2f8a4a").clear(2, 12, 2, 38, 13, 20).box(2, 12, 2, 38, 13, 20, "#2f8a4a"); for (const [x, z, c] of [[10, 8, "#f6f2ea"], [26, 10, "#d94f4f"], [28, 12, "#f2c14e"], [27, 14, "#3f74c9"]] as const) g.box(x, 13, z, x + 1, 14, z + 1, c); }
      if (shape.id === "foosball") { legs(g, 1, 1, 23, 13, 8, p.dark); g.box(0, 8, 0, 24, 13, 14, grain(p)).box(1, 12, 1, 23, 13, 13, "#2f8a4a"); for (let x = 3; x < 22; x += 4) g.box(x, 13, -1, x + 1, 14, 15, "#9aa3ad").box(x, 12, 5, x + 1, 14, 6, x % 8 === 3 ? "#d94f4f" : "#3f74c9"); }
      if (shape.id === "hoop") { g.box(6, 0, 0, 10, 2, 6, DARK).box(7, 2, 1, 9, 40, 3, p.dark).box(0, 34, 2, 16, 46, 3, "#f6f2ea").box(5, 36, 3, 11, 40, 3, "#d94f4f"); g.cylinder(8, 35, 7, 3.5, 1, (x, _y, z) => ((x - 7.5) ** 2 + (z - 6.5) ** 2 > 2.5 ** 2 ? "#e0703a" : null)); }
      if (shape.id === "treadmill") { g.box(1, 0, 0, 13, 3, 28, p.dark).box(2, 3, 2, 12, 3, 26, DARK).box(1, 3, 1, 13, 4, 27, (_x, _y, z) => (z % 2 ? "#33363d" : "#2b2f36")); g.box(1, 4, 0, 2, 20, 2, p.main).box(12, 4, 0, 13, 20, 2, p.main).box(1, 18, 0, 13, 22, 3, p.main).box(3, 19, 3, 11, 21, 3, SCREEN, A.glow); }
      if (shape.id === "dumbbells") { g.box(0, 0, 0, 24, 2, 8, p.dark).box(1, 2, 1, 23, 8, 7, (x, y) => (y === 7 ? p.main : null)); for (let x = 2; x < 22; x += 5) g.box(x, 8, 2, x + 1, 10, 6, DARK).box(x + 3, 8, 2, x + 4, 10, 6, DARK).box(x, 9, 3, x + 4, 10, 5, "#9aa3ad"); }
      if (shape.id === "yoga") g.box(0, 0, 0, 10, 1, 28, (_x, _y, z) => (z % 6 === 0 ? "#9a76d1" : "#7d5ab5"));
      if (shape.id === "dartboard") g.box(0, 0, 0, 10, 10, 1, (x, y) => { const r = Math.hypot(x - 4.5, y - 4.5); return r > 5 ? null : r < 1 ? "#d94f4f" : Math.floor(Math.atan2(y - 4.5, x - 4.5) * 3) % 2 ? (r < 3 ? "#2b2f36" : "#f6f2ea") : "#4aa36c"; });
    } };
  });

const scifi = variants("scifi", "Sci-fi", "Sci-fi",
  [{ id: "holo-table", name: "holo table" }, { id: "crystal", name: "power crystal" }, { id: "cryo-pod", name: "cryo pod" }, { id: "console", name: "control console" }, { id: "beacon", name: "beacon" }, { id: "drone", name: "hover drone" }, { id: "reactor", name: "mini reactor" }, { id: "teleporter", name: "teleport pad" }],
  NEON, (shape, p) => {
    const size: Record<string, [number, number, number]> = { "holo-table": [20, 22, 20], crystal: [10, 20, 10], "cryo-pod": [14, 32, 12], console: [20, 16, 10], beacon: [6, 28, 6], drone: [10, 20, 10], reactor: [16, 24, 16], teleporter: [24, 4, 24] };
    return { size: size[shape.id]!, collision: shape.id !== "teleporter", build: (g) => {
      if (shape.id === "holo-table") g.cylinder(10, 0, 10, 8, 10, "#3a3f47").cylinder(10, 10, 10, 9, 1, "#5f6b7a").cylinder(10, 11, 10, 7, 1, p.main, A.glow).blob(10, 16, 10, 4, 4, 4, (x, y, z) => (n(x, y, z) > 0.55 ? p.light : null), A.spin);
      if (shape.id === "crystal") g.box(2, 0, 2, 8, 2, 8, "#3a3f47").box(0, 0, 0, 10, 20, 10, (x, y, z) => (Math.abs(x - 4.5) + Math.abs(z - 4.5) < (y < 12 ? (y - 1) * 0.4 + 1 : (20 - y) * 0.6) ? (n(x, y, z) > 0.7 ? p.light : p.main) : null), A.glow);
      if (shape.id === "cryo-pod") g.box(0, 0, 0, 14, 3, 12, "#3a3f47").box(1, 3, 1, 13, 30, 11, "#9aa3ad").box(3, 5, 10, 11, 28, 12, "#bfe7f5").box(5, 10, 9, 9, 24, 10, p.light, A.glow).box(0, 30, 0, 14, 32, 12, "#3a3f47").box(2, 31, 11, 12, 32, 12, p.main, A.blink);
      if (shape.id === "console") { g.box(0, 0, 0, 20, 10, 10, "#3a3f47").box(0, 10, 0, 20, 16, 4, "#3a3f47").box(1, 11, 4, 19, 15, 4, SCREEN, A.glow); for (let x = 2; x < 18; x += 3) g.set(x, 10, 7, pick([p.main, p.accent, "#ffbf4f"], x, 0, 0), A.blink); }
      if (shape.id === "beacon") g.box(1, 0, 1, 5, 2, 5, "#3a3f47").box(2, 2, 2, 4, 22, 4, "#9aa3ad").box(1, 22, 1, 5, 28, 5, p.main, A.blink);
      if (shape.id === "drone") g.box(3, 12, 3, 7, 15, 7, "#e8ecef").box(0, 14, 4, 10, 15, 6, "#9aa3ad").box(4, 14, 0, 6, 15, 10, "#9aa3ad").set(5, 13, 7, p.main, A.blink).box(4, 0, 4, 6, 1, 6, p.main, A.glow);
      if (shape.id === "reactor") g.cylinder(8, 0, 8, 8, 4, "#3a3f47").cylinder(8, 4, 8, 5, 16, (x, y, z) => (y % 4 === 0 ? "#5f6b7a" : n(x, y, z) > 0.5 ? p.main : p.light), A.glow).cylinder(8, 20, 8, 7, 4, "#3a3f47");
      if (shape.id === "teleporter") g.cylinder(12, 0, 12, 12, 2, "#3a3f47").cylinder(12, 2, 12, 10, 1, p.main, A.glow).cylinder(12, 2, 12, 6, 2, (x, _y, z) => ((x + z) % 3 === 0 ? p.light : null), A.blink);
    } };
  });

export const FUN_FAMILIES: VoxelPropDef[] = [...lamps, ...neonSigns, ...screens, ...gadgets, ...decorSmall, ...wallArt, ...statues, ...sports, ...scifi];
void fabric;
