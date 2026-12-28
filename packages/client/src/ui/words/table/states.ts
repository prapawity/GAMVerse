import type { Words } from "../words";

/** What stands where contents are missing. Five different things, five different sentences. */
export const STATES = {
  "state.loading": { th: "กำลังโหลด", en: "Loading" },
  "state.loadingLong": { th: "กำลังโหลดข้อมูลนานกว่าปกติ", en: "Loading is taking longer than usual." },
  "state.empty": { th: "ยังไม่มีข้อมูล", en: "No data yet" },
  "state.failed": { th: "โหลดไม่สำเร็จ", en: "Unable to load" },
  "state.failedHelp": { th: "ส่วนอื่นยังใช้ได้ตามปกติ", en: "Other features remain available." },
  "state.offline": { th: "ไม่มีอินเทอร์เน็ต", en: "No internet connection" },
  "state.offlineHelp": { th: "ระบบจะโหลดอัตโนมัติเมื่อเชื่อมต่อได้", en: "Loads automatically when connected." },
  "state.noRight": { th: "ไม่มีสิทธิ์เข้าถึงส่วนนี้", en: "Access denied" },
  "state.noRightHelp": { th: "ติดต่อผู้ดูแลออฟฟิศเพื่อขอสิทธิ์", en: "Contact an office admin for access." },
  "line.lost": { th: "การเชื่อมต่อขาดหาย กำลังเชื่อมต่อใหม่", en: "Connection lost. Reconnecting…" },
  "line.lostHelp": { th: "ผู้อื่นยังไม่ได้ยินเสียงหรือเห็นภาพของคุณ", en: "Others cannot hear or see you." },
  "line.try": { th: "เชื่อมต่อครั้งที่ {number}", en: "Connection attempt {number}" },
  "line.nextTry": { th: "เชื่อมต่ออีกครั้งใน {seconds} วินาที", en: "Reconnecting in {seconds} seconds" },
  "line.back": { th: "เชื่อมต่อแล้ว", en: "Connected" },
  "line.weak": { th: "การเชื่อมต่อไม่เสถียร เสียงอาจขาดช่วง", en: "Unstable connection. Audio may be interrupted." },
} as const satisfies Record<string, Words>;
