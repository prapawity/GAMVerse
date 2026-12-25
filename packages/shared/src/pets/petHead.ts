import type { FigurePart } from "../figures/figure.js";
import type { Clay } from "./clay.js";
import { paintCrown } from "./petCrowns.js";
import { paintEars, paintHorns } from "./petEars.js";
import { BLUSH, paintBeak, paintCheeks, paintEyes, paintMuzzle, type HeadBox } from "./petFace.js";
import type { PetLook } from "./petLook.js";
import type { PetJoint } from "./petPose.js";
import { coatPaint } from "./petTorso.js";

/** What lies behind the face and is painted before it. */
const BEHIND_FACE: ReadonlySet<string> = new Set(["mane", "frill", "lumps"]);

/** The head with everything on it, its closed and smiling eyes and its open mouth; from behind it has no face. `chin` and `front` say where it is. */
export function headParts(clay: Clay, look: PetLook, chin: number, front: number, joint: PetJoint = "head"): FigurePart<PetJoint>[] {
  const { size: [w, h, d], round, coat = { main: look.coat.main }, eyes, muzzle, beak, ears, horns, crowns = [], cheeks = BLUSH } = look.head;
  const box: HeadBox = { x: w / 2, y: chin, top: chin + h, back: front - d, front };
  for (const crown of crowns) if (BEHIND_FACE.has(crown.kind)) paintCrown(clay, box, crown);
  if (round) clay.solid([-box.x, chin, box.back], [box.x, box.top, front], round, coatPaint(coat));
  else clay.dome([-box.x, chin, box.back], [box.x, box.top, front], coatPaint(coat));
  const away = clay.view === "back", mouth = muzzle && !away ? paintMuzzle(clay, box, muzzle) : null;
  if (beak && !away) paintBeak(clay, box, beak);
  if (ears) paintEars(clay, box, ears);
  if (horns) paintHorns(clay, box, horns);
  for (const crown of crowns) if (!BEHIND_FACE.has(crown.kind)) paintCrown(clay, box, crown);
  if (away) return [clay.part(joint)];
  if (cheeks !== false) paintCheeks(clay, box, eyes, cheeks);
  const { closed, happy } = paintEyes(clay, box, eyes);
  return [clay.part(joint), closed.part(joint, "closed"), happy.part(joint, "happy"), ...(mouth && !mouth.empty ? [mouth.part(joint, "mouth")] : [])];
}
