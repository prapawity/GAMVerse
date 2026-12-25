import type { Facing, FigurePart } from "../../figures/figure.js";
import { moved, movedTo, STILL, type Placement, type Vec3 } from "../../figures/placement.js";
import { toneRgb as tone, type Rgb } from "../../voxelArt/artColour.js";
import { JOINTS } from "../personBody.js";
import { onFixedRows } from "../personPicture.js";
import type { Hand, PersonPose } from "../personPose.js";
import { flipped, intoFigure, lined, plate } from "../pictureBlock.js";

// The hands of poses/hands.ts drawn for pictures, where a turned hand of a few cubes would be a smear. Seen from the front
// the right side of a drawing is away from the body, from the side it is ahead.

const HANDS = {
  palm: { rows: [".#-#.", ".#-##", "##-##", "#####", ".###.", ".###."], grip: [2.5, 1.5] },
  thumb: { rows: ["##...", "##...", "##...", "#####", "##---", "#####"], grip: [2.5, 1.5] },
  finger: { rows: ["####...", "#######", "#--#...", "####..."], grip: [2, 2] },
  fingerUp: { rows: [".##.", ".##.", ".##.", "####", "#--#", "####"], grip: [2, 1.5] },
  pressed: { rows: ["..#..", ".#-#.", ".#-#.", "##-##", "##-##", "##-##", ".#-#."], grip: [2.5, 3] },
  pressedAside: { rows: ["..#", ".##", ".##", "###", "###", "##.", "##."], grip: [1, 3] },
} as const satisfies Record<string, { rows: readonly string[]; grip: readonly [number, number] }>;
const FOLD = 0.8, DEEP = 2;
/** The middle of the pressed hands before the chin: ahead of the middle of the body and up, in pixels. */
const PRESSED_FRONT: Vec3 = [0, 24, 10], PRESSED_ASIDE = { ahead: 14, high: 14 };
/** A forearm that is steeper than this points up. */
const UPRIGHT = 0.35;

/** The parts to draw, and where each one goes. Their joints are names of their own. */
export function handsInPicture(pose: PersonPose, places: Record<string, Placement>, skin: Rgb, facing: Facing): { parts: FigurePart[]; at: Record<string, Placement> } {
  const parts: FigurePart[] = [], at: Record<string, Placement> = {}, aside = facing % 2 === 1;
  const draw = (joint: string, id: keyof typeof HANDS, place: Vec3, mirror: boolean) => {
    const { rows, grip: [x, y] } = HANDS[id], drawn = { grid: lined(plate(rows, { "#": skin, "-": tone(skin, FOLD) }, DEEP)), corner: [-Math.round(x), -Math.round(y / 0.75), 1] as Vec3 };
    const block = intoFigure(mirror ? flipped(drawn) : drawn, facing);
    parts.push({ joint, ...block }); at[joint] = movedTo(STILL, onFixedRows(place, facing, block.corner[1]));
  };
  for (const hand of ["L", "R"] as Hand[]) {
    const shape = pose.shapes?.[hand], fore = places[`fore${hand}`]!, [x, y, z] = JOINTS.palm;
    if (shape) draw(`hand${hand}`, shape === "finger" && -fore[4] > UPRIGHT ? "fingerUp" : shape, moved(fore, [hand === "L" ? -x : x, y, z]), aside ? facing === 3 : (hand === "L") !== (facing === 2));
  }
  if (pose.pressed) draw("pressed", aside ? "pressedAside" : "pressed", aside ? [0, PRESSED_ASIDE.high, PRESSED_ASIDE.ahead] : PRESSED_FRONT, facing === 3);
  return { parts, at };
}
