import type { ArtGrid } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, type ArtModelDef, type LocalText } from "../artModelTypes.js";
import { FRAMES, FRAME_DEPTH, FRAME_EDGE, framed } from "./wallsCommon.js";
import * as motifs from "./wallsMotifs.js";
import { Painting } from "./wallsPainting.js";

// Framed pictures.

type PictureDef = {
  id: string;
  name: LocalText;
  search: readonly string[];
  w: number;
  h: number;
  paint: motifs.Motif;
  mat?: Rgb;
};

const EYE_LEVEL = 36;

const PICTURES: readonly PictureDef[] = [
  {
    id: "mountains",
    name: { en: "Painting, mountains at sunset", th: "ภาพวาดภูเขายามเย็น" },
    search: ["landscape", "วิว", "พระอาทิตย์ตก"],
    w: 46,
    h: 30,
    paint: motifs.sunsetMountains,
  },
  {
    id: "sea",
    name: { en: "Painting, sea and sail", th: "ภาพวาดทะเลกับเรือใบ" },
    search: ["boat", "ocean", "เรือ", "ทะเล"],
    w: 40,
    h: 30,
    paint: motifs.seaAndSail,
  },
  {
    id: "city-night",
    name: { en: "Painting, city at night", th: "ภาพวาดเมืองยามค่ำคืน" },
    search: ["skyline", "ตึก", "กลางคืน"],
    w: 54,
    h: 30,
    paint: motifs.cityAtNight,
  },
  {
    id: "cat",
    name: { en: "Cat portrait", th: "ภาพเหมือนแมว" },
    search: ["pet", "แมว"],
    w: 26,
    h: 30,
    paint: motifs.catPortrait,
  },
  {
    id: "dog",
    name: { en: "Dog portrait", th: "ภาพเหมือนหมา" },
    search: ["pet", "หมา", "สุนัข"],
    w: 26,
    h: 30,
    paint: motifs.dogPortrait,
  },
  {
    id: "fruit",
    name: { en: "Still life with fruit", th: "ภาพวาดผลไม้บนโต๊ะ" },
    search: ["food", "ผลไม้"],
    w: 36,
    h: 28,
    paint: motifs.fruitStillLife,
  },
  {
    id: "abstract",
    name: { en: "Abstract shapes", th: "ภาพนามธรรมรูปทรง" },
    search: ["modern", "สมัยใหม่"],
    w: 26,
    h: 34,
    paint: motifs.abstractShapes,
  },
  {
    id: "leaf",
    name: { en: "Botanical print", th: "ภาพใบไม้" },
    search: ["plant", "leaf", "พฤกษา"],
    w: 20,
    h: 28,
    paint: motifs.botanicalLeaf,
  },
  {
    id: "moon",
    name: { en: "Moon and clouds", th: "ภาพพระจันทร์กับเมฆ" },
    search: ["night", "ดวงจันทร์"],
    w: 30,
    h: 30,
    paint: motifs.moonAndClouds,
  },
  {
    id: "temple",
    name: { en: "Painting, Thai temple at dusk", th: "ภาพวาดวัดไทยยามโพล้เพล้" },
    search: ["wat", "stupa", "วัด", "เจดีย์"],
    w: 48,
    h: 34,
    paint: motifs.templeAtDusk,
  },
  {
    id: "elephants",
    name: { en: "Painting, elephants", th: "ภาพวาดช้างแม่ลูก" },
    search: ["animal", "ช้าง"],
    w: 48,
    h: 28,
    paint: motifs.elephants,
  },
  {
    id: "rice-field",
    name: { en: "Painting, rice field", th: "ภาพวาดทุ่งนา" },
    search: ["farm", "ชาวนา", "ควาย", "นา"],
    w: 50,
    h: 30,
    paint: motifs.riceField,
  },
  {
    id: "floating-market",
    name: { en: "Painting, floating market", th: "ภาพวาดตลาดน้ำ" },
    search: ["boat", "canal", "เรือ", "คลอง"],
    w: 50,
    h: 34,
    paint: motifs.floatingMarket,
  },
  {
    id: "rocket",
    name: { en: "Space rocket", th: "ภาพจรวดในอวกาศ" },
    search: ["space", "อวกาศ"],
    w: 26,
    h: 36,
    paint: motifs.spaceRocket,
  },
  {
    id: "retro-sun",
    name: { en: "Retro sun", th: "ภาพพระอาทิตย์ย้อนยุค" },
    search: ["sunset", "palm", "เรโทร"],
    w: 28,
    h: 34,
    paint: motifs.retroSun,
  },
  {
    id: "world-map",
    name: { en: "Map of the world", th: "แผนที่โลก" },
    search: ["travel", "แผนที่"],
    w: 70,
    h: 38,
    paint: motifs.worldMap,
  },
  {
    id: "blueprint",
    name: { en: "Blueprint", th: "แบบแปลนบ้าน" },
    search: ["plan", "design", "แปลน"],
    w: 46,
    h: 28,
    paint: motifs.blueprint,
  },
  { id: "koi", name: { en: "Picture of koi", th: "ภาพปลาคาร์ป" }, search: ["fish", "ปลา"], w: 40, h: 26, paint: motifs.koiPond },
  {
    id: "balloons",
    name: { en: "Hot-air balloons", th: "ภาพบอลลูน" },
    search: ["sky", "ท้องฟ้า"],
    w: 40,
    h: 32,
    paint: motifs.balloons,
  },
  {
    id: "cherry",
    name: { en: "Cherry branch", th: "ภาพกิ่งซากุระ" },
    search: ["blossom", "flower", "ดอกไม้"],
    w: 26,
    h: 32,
    paint: motifs.cherryBranch,
  },
  { id: "whale", name: { en: "Little whale", th: "ภาพวาฬน้อย" }, search: ["sea", "ปลาวาฬ"], w: 42, h: 28, paint: motifs.whale },
];

function hangPicture({ w, h, paint }: PictureDef, frame: Rgb): ArtGrid {
  const canvas = new Painting(w, h, FRAME_EDGE);
  paint(canvas);
  return framed(canvas, frame);
}

export const PICTURE_MODELS: readonly ArtModelDef[] = PICTURES.flatMap((picture) =>
  inFinishes(FRAMES, (finish) => ({
    model: `picture-${picture.id}`,
    category: "walls",
    name: picture.name,
    search: ["picture", "painting", "art", "รูปภาพ", "กรอบรูป", ...picture.search],
    size: [picture.w + FRAME_EDGE * 2, picture.h + FRAME_EDGE * 2, FRAME_DEPTH],
    wall: EYE_LEVEL,
    build: () => hangPicture(picture, finish.colour),
  })),
);
