import { toneRgb as tone, type Rgb } from "../voxelArt/artColour.js";
import { ArtGrid, PERSON_FRONT_LIGHT } from "../voxelArt/artGrid.js";
import type { FigurePart } from "../figures/figure.js";
import type { PersonBone } from "./body/cloth.js";
import { armGrids, legGrids } from "./body/limbs.js";
import { CHEST, PAPER, tailor, TRUNK } from "./body/measures.js";
import { PAINT_TOP } from "./body/tops.js";
import { paintWorn } from "./body/worn.js";
import { OWN_HEM } from "./parts/castTops.js";
import { TAILS } from "./parts/castBacks.js";
import type { PersonLook } from "./personLook.js";
import type { PersonJoint } from "./personPose.js";

export { JOINTS, TRUNK } from "./body/measures.js";
export type BodyPart = Omit<FigurePart<PersonBone>, "only">;

/** These show what is worn below them, so without a second colour that is white. */
const OPEN_TOPS: ReadonlySet<string> = new Set(["suit", "cardigan", "jacket", "apron", "life-vest"]);
const NO_BELT: ReadonlySet<string> = new Set(["dress", "robe", "tunic", "overalls", ...OWN_HEM]);
const trimOf = (look: PersonLook) => look.trim ?? (OPEN_TOPS.has(look.topStyle ?? "") ? PAPER : tone(look.top, 1.25));
/** Cloth beside the arm lies in shade, so that arms stand out from the trunk of the same colour. */
const SIDE_SHADE = 0.8;

/** Trunk with clothes, and what is worn around the neck and on the back. */
function trunkGrid(look: PersonLook, trim: Rgb, profile: boolean): ArtGrid {
  const g = new ArtGrid(TRUNK.nx, TRUNK.ny, TRUNK.nz, PERSON_FRONT_LIGHT), { x: cx, z: cz } = TRUNK, style = look.topStyle ?? "plain", t = tailor(g, look.top, trim, look.extra);
  PAINT_TOP[style](t);
  if (look.bottom === "skirt") t.flare(4, 0.4, (x, y) => ((x + (y >> 3)) % 4 === 0 ? tone(look.legs, 0.86) : look.legs));
  else if (!NO_BELT.has(style)) t.band(CHEST.low, 1, tone(look.legs, 0.9));
  for (const x of [CHEST.left, CHEST.left + CHEST.wide - 1]) g.box(cx + x, CHEST.low, cz + CHEST.back, 1, CHEST.high - CHEST.low, CHEST.deep, (px, py, pz) => {
    const cell = g.at(px, py, pz); return cell ? tone(cell & 0xffffff, SIDE_SHADE) : null;
  });
  paintWorn(g, look, trim, profile);
  return g;
}

/**
 * The trunk as pictures from the side need it: two cubes deeper, and its front edge in the colour of the middle of the
 * chest, so that a tie, an apron or an open jacket shows as a stripe.
 */
function inProfile(front: ArtGrid): ArtGrid {
  const { nx, ny, nz } = front, out = new ArtGrid(nx, ny, nz, front.frontLight), middle = TRUNK.x - 1, edge = TRUNK.z + CHEST.front, seamBack = TRUNK.z - 3, seamFront = TRUNK.z + 2;
  for (let y = 0; y < ny; y += 1) {
    const stripe = front.at(middle, y, edge);
    for (let z = 0; z < nz; z += 1) {
      const from = z <= seamBack ? z + 1 : z >= seamFront ? z - 1 : z;
      if (from >= nz) continue;
      for (let x = 0; x < nx; x += 1) { const cell = front.at(x, y, from); if (cell) out.cells[(y * nz + z) * nx + x] = z >= edge && from <= edge && stripe ? stripe : cell; }
    }
  }
  return out;
}

/** Below this height a cape hangs from its own joint. */
const CLOAK_FOLD = 12;
const CLOAKS: ReadonlySet<string> = new Set(["cape", "leaf-cloak"]), HANGING: ReadonlySet<string> = new Set<string>(TAILS);
/** Skirts, tails and the lower half of capes are parts of their own: they are lifted on a seat, and capes swing. */
function clothParts(grid: ArtGrid, look: PersonLook): BodyPart[] {
  const corner = [-TRUNK.x, 0, -TRUNK.z] as const, behind = TRUNK.z + CHEST.back - 1, cloak = CLOAKS.has(look.back ?? ""), tail = HANGING.has(look.back ?? "");
  const boneOf = (y: number, z: number): PersonBone => (z <= behind && (tail || (cloak && y < CLOAK_FOLD)) ? (cloak ? "cloak" : "hem") : y < CHEST.low ? "hem" : "body");
  const parts = new Map<PersonBone, ArtGrid>([["body", grid]]);
  for (let y = 0, i = 0; y < grid.ny; y += 1) for (let z = 0; z < grid.nz; z += 1) {
    const bone = boneOf(y, z);
    if (bone === "body") { i += grid.nx; continue; }
    for (let x = 0; x < grid.nx; x += 1, i += 1) {
      const cell = grid.cells[i]!;
      if (!cell) continue;
      let own = parts.get(bone);
      if (!own) parts.set(bone, own = new ArtGrid(grid.nx, grid.ny, grid.nz, grid.frontLight));
      own.cells[i] = cell; grid.cells[i] = 0;
    }
  }
  return [...parts].map(([joint, own]) => ({ joint, grid: own, corner }));
}

/** Everything below the head. `profile` is the body for pictures from the side. */
export function bodyParts(look: PersonLook, profile: boolean): BodyPart[] {
  const trim = trimOf(look), trunk = trunkGrid(look, trim, profile), parts = clothParts(profile ? inProfile(trunk) : trunk, look);
  for (const [side, name] of [[-1, "L"], [1, "R"]] as const) {
    const { upper, fore } = armGrids(look, side, trim), { thigh, shin } = legGrids(look, side, trim, profile);
    for (const [joint, limb] of [[`leg${name}`, thigh], [`shin${name}`, shin], [`arm${name}`, upper], [`fore${name}`, fore]] as const satisfies readonly (readonly [PersonJoint, unknown])[]) parts.push({ joint, ...limb });
  }
  return parts;
}
