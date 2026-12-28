import { personSettings } from "../../settings/browserSettings";

/** What a figure does, as the English name says it behind the dot. The own name of a figure stays as it is. */
const THAI_WORK: Record<string, string> = {
  Captain: "หัวหน้าหน่วย", Pathfinder: "นักบุกเบิก", Healer: "ผู้เยียวยา", Sentinel: "ผู้พิทักษ์", Tracker: "นักสะกดรอย",
  Seer: "ผู้หยั่งรู้", Duelist: "นักประลอง", Scout: "หน่วยลาดตระเวน", Alchemist: "นักเล่นแร่แปรธาตุ", Herald: "ผู้ส่งสาร",
  "Project lead": "หัวหน้าโครงการ", "Tour guide": "ไกด์นำเที่ยว", "Event planner": "คนจัดงาน", Strongman: "จอมพลัง", Beekeeper: "คนเลี้ยงผึ้ง",
  Programmer: "โปรแกรมเมอร์", Firefighter: "นักดับเพลิง", "Noodle cook": "คนทำก๋วยเตี๋ยว", Robot: "หุ่นยนต์", "Sleigh driver": "คนขับเลื่อน",
  Ranger: "เจ้าหน้าที่ป่าไม้", "Lighthouse keeper": "คนเฝ้าประภาคาร", "Map maker": "คนทำแผนที่", Skater: "นักสเก็ตบอร์ด", "Choir singer": "นักร้องประสานเสียง",
  Stargazer: "คนดูดาว", Surfer: "นักโต้คลื่น", "Tunnel digger": "คนขุดอุโมงค์", Astronaut: "นักบินอวกาศ", Diver: "นักดำน้ำ",
  "Rocket engineer": "วิศวกรจรวด", Juggler: "นักโยนของ", "Game artist": "นักวาดเกม", Teacher: "ครู", Postwoman: "บุรุษไปรษณีย์หญิง",
  Goatherd: "คนเลี้ยงแพะ", "Ice skater": "นักสเก็ตน้ำแข็ง", "Punk drummer": "มือกลองพังก์", Accountant: "นักบัญชี", "Net mender": "คนซ่อมแห",
  Miner: "คนงานเหมือง", "Iron Fist": "หมัดเหล็ก", "Morning runner": "นักวิ่งตอนเช้า", Weaver: "ช่างทอผ้า", Stonemason: "ช่างหิน",
  Builder: "ช่างก่อสร้าง", "Night shift": "คนทำกะดึก", Woodcutter: "คนตัดไม้", "Sound engineer": "ช่างเสียง", Journalist: "นักข่าว",
  "Shell collector": "คนเก็บเปลือกหอย", "Frost queen": "ราชินีน้ำแข็ง", Fiddler: "นักไวโอลิน", "Test pilot": "นักบินทดสอบ", Courier: "คนส่งของ",
  "Herb picker": "คนเก็บสมุนไพร", "Yoga teacher": "ครูโยคะ", "Site engineer": "วิศวกรหน้างาน", "Toy maker": "คนทำของเล่น", "Help desk": "ฝ่ายช่วยเหลือ",
  Intern: "นักศึกษาฝึกงาน", Copywriter: "นักเขียนโฆษณา", Trainee: "พนักงานฝึกหัด", "Ski racer": "นักแข่งสกี", "Moon keeper": "ผู้ดูแลดวงจันทร์",
  Librarian: "บรรณารักษ์", Crooner: "นักร้องเพลงหวาน", Finance: "ฝ่ายการเงิน", "Lagoon singer": "นักร้องริมทะเล", Fishmonger: "คนขายปลา",
  Mechanic: "ช่างเครื่อง", "Friendly zombie": "ซอมบี้ใจดี", "Office host": "ผู้ต้อนรับ", "Bike messenger": "คนส่งของด้วยจักรยาน", Forager: "คนหาของป่า",
  Lawyer: "ทนายความ", Nurse: "พยาบาล", Barista: "บาริสต้า", "Harbour pilot": "คนนำร่องเรือ", "Star singer": "นักร้องดัง",
  "Gingerbread baker": "คนทำขนมปังขิง", Carpenter: "ช่างไม้", "Always cold": "หนาวตลอด", Magician: "นักมายากล", Sales: "ฝ่ายขาย",
  "Facility manager": "ผู้จัดการอาคาร", Baker: "คนทำขนมปัง", Warehouse: "ฝ่ายคลังสินค้า", Deckhand: "ลูกเรือ", Painter: "ช่างทาสี",
  "Fortune teller": "หมอดู", Inventor: "นักประดิษฐ์", Analyst: "นักวิเคราะห์", "Disco king": "ราชาดิสโก้", Drummer: "มือกลอง",
  Director: "ผู้อำนวยการ", Florist: "คนขายดอกไม้", "Tea lady": "คนชงชา", "Snow plough driver": "คนขับรถกวาดหิมะ", Archivist: "คนดูแลเอกสารเก่า",
  Dancer: "นักเต้น", Potter: "ช่างปั้น", Illustrator: "นักวาดภาพ", "Sun keeper": "ผู้ดูแลดวงอาทิตย์", Gardener: "คนสวน",
  Designer: "นักออกแบบ", "Tea carrier": "คนขนชา", Birdwatcher: "คนดูนก", Videographer: "ช่างวิดีโอ", "Gem cutter": "ช่างเจียระไน",
  Mountaineer: "นักปีนเขา", Toadstool: "เห็ด", Notary: "ทนายรับรองเอกสาร", Watchmaker: "ช่างนาฬิกา", "Candle maker": "คนทำเทียน",
  Druid: "ผู้พิทักษ์ป่า", "Kite flyer": "คนเล่นว่าว", "Shade Reaper": "ยมทูตเงา", Translator: "นักแปล", Visitor: "ผู้มาเยือน", "Social media": "ฝ่ายโซเชียล",
  Crab: "ปู", Sheep: "แกะ", "Paper lantern": "โคมกระดาษ", "Moon moth": "ผีเสื้อกลางคืน", "Midnight cat": "แมวเที่ยงคืน", Penguin: "เพนกวิน",
  "Polar bear": "หมีขาว", Squirrel: "กระรอก", Fox: "จิ้งจอก", Rabbit: "กระต่าย", Hedgehog: "เม่น", Ladybird: "เต่าทอง", Bear: "หมี", Dinosaur: "ไดโนเสาร์",
  "Moss golem": "ยักษ์มอส", "Ember golem": "ยักษ์ถ่านไฟ", "Crystal golem": "ยักษ์แก้ว", "Sand golem": "ยักษ์ทราย",
  Survivor: "ผู้รอดชีวิต", Hooded: "ใส่ฮู้ด",
};
/** Figures without a name of their own, and the headings of the list. */
const THAI_WHOLE: Record<string, string> = {
  "Ember covenant": "พันธสัญญาเปลวไฟ", "Wind couriers": "ผู้ส่งสารสายลม", "Dusk wardens": "ผู้พิทักษ์สนธยา", "Moon explorers": "นักสำรวจจันทรา", "Crystal circle": "วงแหวนผลึก", "River guardians": "ผู้รักษาสายน้ำ", "Copper vanguard": "ทัพหน้าทองแดง", "Aurora runners": "นักวิ่งแสงเหนือ", "Cloud rangers": "พรานเมฆา",
  Barbarian: "นักรบป่า", Knight: "อัศวิน", Mage: "จอมเวท", Ranger: "พรานป่า", Rogue: "จอมโจร", "Hooded rogue": "จอมโจรใส่ฮู้ด", "Current character": "ตัวละครตอนนี้",
  Harbour: "ท่าเรือ", "Mountain post": "บ้านบนเขา", "Night market": "ตลาดกลางคืน", "Winter court": "เมืองหนาว", Forest: "ป่า", Town: "ในเมือง", Quarry: "เหมืองหิน", "Sky and stars": "ฟ้าและดาว",
};
const DOT = " · ";

/** The name of a figure or of a group of figures in Thai; what has no Thai word stays as it is. */
export function thaiFigureName(name: string): string {
  const at = name.indexOf(DOT);
  if (at < 0) return THAI_WHOLE[name] ?? name;
  const own = name.slice(0, at), work = name.slice(at + DOT.length);
  return `${THAI_WHOLE[own] ?? own}${DOT}${THAI_WORK[work] ?? work}`;
}
export const figureName = (name: string): string => personSettings.shown().language === "th" ? thaiFigureName(name) : name;

/** Tiles show the name; the preview and accessible label retain the occupation. */
export function figureNameParts(label: string): { name: string; occupation: string } {
  const at = label.indexOf(DOT);
  return at < 0 ? { name: label, occupation: "" } : { name: label.slice(0, at), occupation: label.slice(at + DOT.length) };
}
