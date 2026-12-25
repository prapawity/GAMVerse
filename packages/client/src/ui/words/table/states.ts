import type { Words } from "../words";

/** What stands where contents are missing. Five different things, five different sentences. */
export const STATES = {
  "state.loading": { th: "กำลังเปิดให้", en: "Loading" },
  "state.loadingLong": { th: "ใช้เวลานานกว่าปกติ รอต่อหรือลองใหม่ก็ได้", en: "This takes longer than usual. You can wait or try again" },
  "state.empty": { th: "ยังไม่มีอะไรที่นี่", en: "Nothing here yet" },
  "state.failed": { th: "เปิดไม่ได้", en: "This could not be opened" },
  "state.failedHelp": { th: "ส่วนอื่นยังใช้ได้ตามปกติ", en: "Everything else still works" },
  "state.offline": { th: "ตอนนี้ไม่มีอินเทอร์เน็ต", en: "There is no internet at the moment" },
  "state.offlineHelp": { th: "ต่อได้แล้วจะเปิดให้เอง", en: "It opens by itself when the line is back" },
  "state.noRight": { th: "คุณยังไม่มีสิทธิ์ดูส่วนนี้", en: "You may not see this yet" },
  "state.noRightHelp": { th: "ขอสิทธิ์ได้จากผู้ดูแลออฟฟิศ", en: "Ask the people who run the office" },
  "line.lost": { th: "เน็ตหลุด กำลังต่อให้ใหม่", en: "Connection lost. Joining again" },
  "line.lostHelp": { th: "ตอนนี้ไม่มีใครได้ยินหรือเห็นคุณ", en: "Nobody hears or sees you now" },
  "line.lostNext": { th: "ไมค์และกล้องจะกลับมาเอง", en: "Mic and camera come back by themselves" },
  "line.try": { th: "ลองครั้งที่ {number}", en: "Try number {number}" },
  "line.nextTry": { th: "ลองใหม่เองในอีก {seconds} วินาที", en: "Tries again in {seconds} seconds" },
  "line.back": { th: "ต่อได้แล้ว", en: "You are connected again" },
  "line.weak": { th: "เน็ตของคุณช้า เสียงอาจขาดเป็นช่วง", en: "Your line is weak. Sound may break up" },
} as const satisfies Record<string, Words>;
