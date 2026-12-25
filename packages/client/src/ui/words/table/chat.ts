import type { Words } from "../words";

/** Chat. */
export const CHAT = {
  "chat.all": { th: "ทุกแชต", en: "All chats" },
  "chat.nearMe": { th: "คนใกล้ฉัน", en: "People near me" },
  "chat.wholeOffice": { th: "ทั้งออฟฟิศ", en: "Whole office" },
  "chat.writeToSomeone": { th: "เขียนหาคนอื่น", en: "Write to someone" },
  "chat.message": { th: "ข้อความ", en: "Message" },
  "chat.none": { th: "ยังไม่มีข้อความ เขียนก่อนได้เลย", en: "No messages yet. Write the first one" },
  "chat.earlier": { th: "เก่ากว่า", en: "Earlier" },
  "chat.newest": { th: "ใหม่สุด", en: "Newest" },
  "chat.newCame": { th: "มีข้อความใหม่", en: "New message" },
  "chat.new": { th: "ข้อความใหม่", en: "New" },
  "chat.attach": { th: "แนบ", en: "Attach" },
  "chat.send": { th: "ส่ง", en: "Send" },
  "chat.sent": { th: "ส่งแล้ว", en: "Sent" },
  "chat.notSent": { th: "ยังไม่ได้ส่ง", en: "Not sent" },
  "chat.noAnswer": { th: "ข้อความอาจยังไม่ถึง เราใส่กลับไว้ในช่องแล้ว ดูด้านบนก่อน แล้วค่อยส่งอีกครั้ง", en: "Your message may not have arrived. It is back in the box. Look above first, then send it again" },
  "chat.open": { th: "เปิดดู", en: "Open" },
} as const satisfies Record<string, Words>;
