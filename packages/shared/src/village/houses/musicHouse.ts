import type { HouseDesign } from "../designTypes.js";
import { tableWithSeats } from "../scenes.js";
import { alongGarden, besideWay, drawYard, gateway, type YardThings } from "./gardens.js";
import { cornerThings, eastWall } from "./houseParts.js";
import { aisleCarpet, alongWalls, type WallThings } from "./middles.js";
import { drawPortrait, dress, type Portrait } from "./portrait.js";

const SEAT = "gv-chair-task-mustard", TREATS = ["gv-drink-coffee-rose", "gv-food-macarons", "gv-drink-bubble-tea-taro", "gv-food-popcorn", "gv-drink-iced-pink-milk"], RECORDS = "gv-record-cabinet-honey";

/** A band and its friends. */
const PEOPLE: readonly Portrait[] = [
  // Plays the guitar.
  { desk: "gv-desk-dressed-1-honey", at: 0.9, chair: SEAT, wall: [["gv-poster-vinyl-plum", 0.9], ["gv-wall-guitar-teal", 1.95], ["gv-wall-guitar-honey", 2.6]], low: [["gv-bookshelf-low-honey", 1.05, "gv-camera-coral", "gv-radio-mustard"]], near: [["gv-guitar-amp-cream", 2.35, 0.5], ["gv-guitar-electric-teal", 2.4, 1.5]] },
  // Mixes the sound.
  { desk: "gv-desk-gaming-pink", at: 1.1, chair: "gv-chair-gaming-plum", wall: [["gv-acoustic-hexagons-plum", 1.3]], low: [["gv-side-table-honey", 0.6, "gv-lava-lamp-candy"], ["gv-guitar-amp-coral", 1.5]], near: [["gv-speaker-tower-plum", 2.55, 0.6], ["gv-headphones-stand-mustard", 2.5, 1.5]] },
  // Collects records.
  { desk: "gv-desk-dressed-3-honey", aside: true, chair: SEAT, wall: [["gv-poster-vinyl-navy", 0.6], ["gv-neon-music-yellow", 2.2]], tall: [[RECORDS, 1.95]], low: [[RECORDS, 1.08]], near: [["gv-record-crate-honey", 2.5, 1.4]], beside: [["gv-guitar-amp-coral", 1.7, 0.4], ["gv-croton-rose", 2.55, 0.4]] },
  // Plays the piano at night.
  { desk: "gv-desk-writing-honey", aside: true, chair: SEAT, onDesk: [["gv-laptop-open-rose", 0, 0]], wall: [["gv-lamp-wall-shade-cream", 0.5], ["gv-picture-moon-gold", 1.9]], tall: [["gv-piano-upright-white", 1.95]], low: [["gv-stage-keyboard-cream", 1.05]], near: [["gv-cat-sitting-tuxedo", 2.5, 1.7]], beside: [["gv-speaker-pair-walnut", 1.7, 0.35], ["gv-anthurium-rose", 2.55, 0.4]] },
  // Listens to old songs.
  { desk: "gv-desk-dressed-4-honey", at: 2.0, chair: SEAT, wall: [["gv-photo-wall-gold", 1.65]], tall: [["gv-gramophone-cabinet-walnut", 0.62]], low: [["gv-chest-of-drawers-honey", 2.1, "gv-gramophone-mustard"]], near: [["gv-cat-sleeping-grey", 0.6, 1.5]], beside: [["gv-record-crate-walnut", 0.55, 0.45]] },
  // Sings.
  { desk: "gv-desk-dressed-2-honey", at: 0.82, chair: SEAT, wall: [["gv-neon-star-yellow", 0.9]], tall: [["gv-karaoke-rose", 2.3]], low: [["gv-bookshelf-low-honey", 1.1, "gv-boombox-teal", "gv-trophy-gold"]], near: [["gv-microphone-stand", 2.4, 1.6]], beside: [["gv-guitar-acoustic-honey", 2.4, 0.4]] },
];

const WALLS: WallThings = { pictures: ["gv-poster-vinyl-coral", "gv-neon-music-pink"], north: ["gv-record-cabinet-honey", "gv-planter-long-mixed-honey", "gv-bookshelf-low-honey"],
  south: ["gv-record-crate-honey", "gv-planter-long-lavender-honey", "gv-bookshelf-low-honey"], spare: [["gv-beanbag-mustard", 0.9, 1.5], ["gv-record-crate-honey", 2.2, 1.4]] };
const YARD: YardThings = { ground: ["deck", "#c98b48"], west: [["gv-bush-flowers-pink", 0.7, 0.62], ["gv-bench-park-honey", 0.5, 2.2, 1]], east: [["gv-bush-flowers-pink", 0.7, 0.62], ["gv-flowers-roses-pink", 0.75, 2.2]],
  boards: ["deck", "#c98b48"], deck: [["gv-picnic-table-honey", 1.4, 1.0], ["gv-planter-long-lavender-honey", 3.9, 0.5]] };

/** Berry red, a grand piano and records. */
export const MUSIC_HOUSE: HouseDesign = {
  id: "music", name: { en: "Music house", th: "บ้านดนตรี" },
  looks: [
    { form: "step", colour: "#b03a63", carpet: "#a8385c", shell: { floor: ["carpet", "#6f568c"], wall: ["dots", "#b03860"], outside: ["siding", "#a83a60"] } },
    { form: "court", colour: "#c08a2a", carpet: "#2f4a80", shell: { floor: ["carpet", "#4a5c86"], wall: ["dots", "#bf8526"], outside: ["siding", "#c8922f"] } },
  ],
  place: (pen, place) => drawPortrait(pen, place, PEOPLE, TREATS),
  middle(pen, middle, { style: { carpet } }) { aisleCarpet(pen, middle, carpet, "#e0a94a"); alongWalls(pen, middle, WALLS); },
  corner(pen, corner, { style: { carpet } }) {
    const { deep } = corner, x = deep ? 2.5 : 1.4, z = deep ? 4.6 : 3;
    dress(pen, pen.against("north", "gv-kitchen-counter-wide-white", 1.1), ["gv-coffee-machine-mustard", "gv-drink-mug-rose", "gv-small-violet-white"]); pen.hang("gv-board-white-coral", 1.45);
    // The piano on its little stage.
    pen.rug(["deck", "#c98b48"], 3.85, 1.5, 2.6, 2.7); pen.put("gv-piano-grand-black", 3.9, 1.35);
    pen.rug(["plush", carpet], x, z, 3.1, 2.9, { shape: "round" });
    tableWithSeats(pen, "gv-table-meeting-round-dressed-honey", x, z, ["gv-chair-visitor-mustard"], deep ? [1, 1, 1, 1] : [1, 0, 1, 0]);
    eastWall(pen, corner, [["gv-poster-vinyl-coral", 2.9], ["gv-neon-music-pink", 4.4]]);
    pen.put("gv-jukebox-coral", deep ? 4.4 : 4.5, deep ? 6.6 : 4.3);
    if (!deep) return;
    eastWall(pen, corner, [["gv-wall-guitar-cherry", 6], ["gv-wall-guitar-black", 7.2]]);
    cornerThings(pen, corner, [["gv-sofa-loveseat-mustard", 0.6, 7, 1], ["gv-record-crate-honey", 0.6, 8.35]]);
  },
  front(pen, front) {
    const scene = 4.4;
    alongGarden(pen, front, 0.7, ["gv-bush-flowers-pink", "gv-flowers-roses-pink", "gv-flowers-lavender", "gv-bush-hydrangea-violet", "gv-flowers-roses-red"], { scene, sceneEast: 1.8 });
    alongGarden(pen, front, 2.0, ["gv-hedge-low-straight-pink-flowers"], { air: 0, scene, sceneEast: 1.8 });
    // A concert in the street.
    if (front.west[1] - front.west[0] > scene) pen.rug(["deck", "#c98b48"], front.west[1] - 2.15, 1.2, 4, 2);
    besideWay(pen, front, [["gv-speaker-tower-plum", 3.65, 0.7], ["gv-microphone-stand", 2.85, 1.4], ["gv-drum-kit-mustard", 1.4, 1.15]], [["gv-tree-cherry-pink", 0.9, 1.7]]);
  },
  yard: (pen, yard) => drawYard(pen, yard, YARD),
  entrance: (pen, way) => gateway(pen, way, { gate: "gv-hedge-arch-pink", mat: "gv-doormat-plain-plum", light: "gv-path-light-coral" }),
};
