import type { Language } from "../../../settings/personSettings";
import type { PersonState } from "../../kit/icons";
import type { Person } from "../frameState";

/** Invented people of the pictures. Nobody of them exists. */
const PICTURES = import.meta.glob<string>("./pictures/*.webp", { eager: true, query: "?url", import: "default" });
export const pictureOf = (name: string): string => PICTURES[`./pictures/${name}.webp`];
const FACES = 28, faceOf = (at: number) => pictureOf(`face-${String(at % FACES).padStart(2, "0")}`);

type Told = readonly [th: string, en: string];
const CAST: readonly (readonly [Told, Told, PersonState, Told])[] = [
  [["สมศรี ใจดี", "Somsri Jaidee"], ["หัวหน้าฝ่ายบัญชี", "Head of finance"], "free", ["", ""]],
  [["ธนา วงศ์ไทย", "Thana Wongthai"], ["ผู้จัดการโครงการ", "Project manager"], "free", ["หน้าห้องประชุม 1", "By meeting room 1"]],
  [["มานี รักเรียน", "Manee Rakrian"], ["นักวิเคราะห์งบประมาณ", "Budget analyst"], "free", ["ลานกลาง", "Main square"]],
  [["วิชัย ทองดี", "Wichai Thongdee"], ["หัวหน้าทีมไอที", "Head of IT"], "free", ["หน้าห้องประชุม 1", "By meeting room 1"]],
  [["ปรียา แสงจันทร์", "Preeya Saengchan"], ["นักออกแบบ", "Designer"], "free", ["ห้องทีมโครงการ", "Project room"]],
  [["อนุชา ศรีสุข", "Anucha Srisuk"], ["ฝ่ายบุคคล", "People team"], "lunch", ["โรงอาหาร", "Canteen"]],
  [["กมล พูนทรัพย์", "Kamon Poonsap"], ["ฝ่ายจัดซื้อ", "Purchasing"], "meeting", ["ห้องประชุม 1", "Meeting room 1"]],
  [["นภา ฟ้าใส", "Napa Fahsai"], ["ฝ่ายออกแบบ", "Design"], "free", ["ลานกลาง", "Main square"]],
  [["จิราพร มั่นคง", "Jiraporn Mankong"], ["ฝ่ายบุคคล", "People team"], "busy", ["โต๊ะของตัวเอง", "Own desk"]],
  [["สุรชัย บุญมา", "Surachai Boonma"], ["ฝ่ายขาย", "Sales"], "coffee", ["โรงอาหาร", "Canteen"]],
  [["ลลิตา งามตา", "Lalita Ngamta"], ["ฝ่ายบัญชี", "Finance"], "free", ["สวน", "Garden"]],
  [["ประเสริฐ สวนงาม", "Prasert Suanngam"], ["ดูแลลูกค้า", "Customer care"], "soon", ["", ""]],
  [["มาลี ดวงดี", "Malee Duangdee"], ["ฝ่ายบัญชี", "Finance"], "away", ["", ""]],
  [["วิไล วงศ์ดี", "Wilai Wongdee"], ["ฝ่ายบัญชี", "Finance"], "free", ["ห้องฝ่ายขาย", "Sales room"]],
  [["วิวัฒน์ พรหมมา", "Wiwat Promma"], ["ฝ่ายขาย", "Sales"], "off", ["", ""]],
  [["โกวิท ศรีสุข", "Kowit Srisuk"], ["ฝ่ายบุคคล", "People team"], "off", ["", ""]],
];
const FIRST: Told = ["สุดา แดง พิมพ์ใจ วันดี จันทร์เพ็ญ รัตนา ดวงใจ ปราณี สมหญิง อัญชลี ศิริพร มณีรัตน์ ลัดดา บุษบา", "Suda Daeng Pimjai Wandee Janpen Rattana Duangjai Pranee Somying Anchalee Siriporn Maneerat Ladda Busaba"];
const LAST: Told = ["สุขสันต์ แสงทอง รักไทย บุญมาก พูลผล มีสุข จันทร์แก้ว", "Suksan Saengthong Rakthai Boonmak Poolpol Meesuk Jankaew"];
const TEAMS: Told = ["บัญชี/ขาย/ออกแบบ/ดูแลลูกค้า/ไอที/บุคคล", "Finance/Sales/Design/Customer care/IT/People team"];
const STATES = ["free", "free", "busy", "free", "meeting", "free", "coffee", "away", "free", "lunch"] as const satisfies readonly PersonState[];
/** 100 people work here with me, 64 are here now. */
const MORE_PEOPLE = 84, MORE_HERE = 50, OFTEN = [1, 2, 3, 4, 6, 8], MY_TEAM = [2, 8, 10, 12, 13];

const cache: Partial<Record<Language, readonly Person[]>> = {};
export function everybody(language: Language): readonly Person[] {
  const pick = language === "th" ? 0 : 1;
  return cache[language] ??= [...CAST.slice(1).map(([name, job, state, place], at): Person => ({ id: `p${at + 1}`, name: name[pick], job: job[pick], picture: faceOf(at + 1), state, place: place[pick] || undefined, often: OFTEN.includes(at + 1), myTeam: MY_TEAM.includes(at + 1), hasDesk: true, more: at + 1 === 3 ? ["ถึง 11:00 แล้วมีประชุม", "until 11:00, then a meeting"][pick] : undefined })),
    ...Array.from({ length: MORE_PEOPLE }, (_, at): Person => ({ id: `p${at + CAST.length}`, name: `${FIRST[pick].split(" ")[at % 14]} ${LAST[pick].split(" ")[(at * 3 + Math.floor(at / 14)) % 7]}`, team: TEAMS[pick].split("/")[at % 6], myTeam: at % 6 === 0, picture: faceOf(at + CAST.length), state: at < MORE_HERE ? STATES[at % 10] : "off" }))];
}
export const nick = (at: number, language: Language): string => CAST[at][0][language === "th" ? 0 : 1].split(" ")[0];
export const fullName = (at: number, language: Language): string => CAST[at][0][language === "th" ? 0 : 1];
export const jobOf = (at: number, language: Language): string => CAST[at][1][language === "th" ? 0 : 1];
export const face = (at: number): string => faceOf(at);
