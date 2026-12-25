import type { LocalText } from "../artLibrary/index.js";
import type { PlaceDesign } from "./designTypes.js";

export type VillageLanguage = keyof LocalText;

/** A name for rooms that have this object. */
type Landmark = { object: RegExp; name: LocalText };
const landmark = (object: RegExp, en: string, th: string): Landmark => ({ object, name: { en, th } });

/** Rooms with a landmark are called after it: "the whale room" is found without counting doors. By design; the first landmark that stands in the room counts, in whatever order the looks come. */
const LANDMARKS: Readonly<Record<string, readonly Landmark[]>> = {
  "meeting-small": [landmark(/^gv-picture-whale/, "Whale room", "ห้องวาฬ"), landmark(/^gv-big-cactus/, "Cactus room", "ห้องกระบองเพชร"), landmark(/^gv-dinosaur/, "Dinosaur room", "ห้องไดโนเสาร์"), landmark(/^gv-model-rocket/, "Rocket room", "ห้องจรวด"), landmark(/^gv-tree-cherry/, "Cherry blossom room", "ห้องซากุระ"), landmark(/^gv-teddy-giant/, "Bear room", "ห้องหมี")],
  "talk-room": [landmark(/^gv-(stockings-)?fireplace/, "Fireside room", "ห้องเตาผิง"), landmark(/^gv-cat-tree/, "Cat room", "ห้องแมว"), landmark(/^gv-bench-swing/, "Swing room", "ห้องชิงช้า"), landmark(/^gv-(chinese|wall)-lanterns/, "Lantern room", "ห้องโคมแดง"), landmark(/^gv-surfboard/, "Beach room", "ห้องชายหาด"), landmark(/^gv-window-rain/, "Rainy day room", "ห้องวันฝนพรำ"), landmark(/^gv-floor-clock/, "Clock room", "ห้องนาฬิกา")],
  "meeting-large": [landmark(/world-map/, "World map room", "ห้องแผนที่โลก"), landmark(/^gv-window-(panorama|wide)/, "Lake room", "ห้องทะเลสาบ"), landmark(/^gv-board-/, "Workshop room", "ห้องเวิร์กช็อป")],
};
/** The name of a room with these objects, or null when its design has no names for landmarks. */
export const landmarkName = (design: string, objects: readonly { asset: string }[]): LocalText | null => LANDMARKS[design]?.find(({ object }) => objects.some(({ asset }) => object.test(asset)))?.name ?? null;

/** A number helps only when `total` is more than one. */
const numbered = (name: string, { number, total }: NameCount): string => (total > 1 ? `${name} ${number}` : name);
/** The name on the sign of a room with these objects: `count` says which one of its design it is. Every look comes again after all looks had their turn. */
export function roomName({ id, name, looks }: PlaceDesign, count: NameCount, objects: readonly { asset: string }[], language: VillageLanguage): string {
  const own = landmarkName(id, objects), turn = (number: number) => Math.floor((number - 1) / looks.length) + 1, look = (count.number - 1) % looks.length;
  return own ? numbered(own[language], { number: turn(count.number), total: count.total > look ? turn(count.total - look) : 1 }) : numbered(name[language], count);
}
/** The name of a garden. */
export const gardenName = (name: LocalText, count: NameCount, language: VillageLanguage): string => numbered(name[language], count);

/** Which one of its kind something is, from 1, and how many of them the village has. */
export type NameCount = { number: number; total: number };
/** Counts the rooms of each kind while they are drawn. With `take` false it only tells how many were drawn so far. */
export function nameCounts(ids: readonly string[]): (id: string, take?: boolean) => NameCount {
  const drawn = new Map<string, number>();
  return (id, take = true) => { const number = (drawn.get(id) ?? 0) + (take ? 1 : 0); drawn.set(id, number); return { number, total: ids.filter((other) => other === id).length }; };
}
