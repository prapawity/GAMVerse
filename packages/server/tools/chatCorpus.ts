import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { normalizeChatText } from "@gammyverse/shared";
import { ChatRateLimiter } from "../src/offices/chat.js";
const text = ["hello", " \r\nhello\rthere \t", "a\u0000b\u000bc\u007fd", "\ufeffhello\u00a0", "\u0085x\u0085", "👋\nworld", "\u2028x\u2029", "", "\u0000\r\n"];
const series = [[0,499,500,1000,1500,2000,2500,4999,5000,5500], [0,5000,5000,5500,6000,6500,7000,7500,10000]];
const rates = series.map(times => { const limiter = new ChatRateLimiter(); return times.flatMap(at => ["alice", "bob"].map(user => ({ user, at, accepted: limiter.accept(user, at) }))); });
writeFileSync(fileURLToPath(new URL("../../../rust/office-server/tests/chat.json",import.meta.url)), JSON.stringify({text:text.map(input=>({input,output:normalizeChatText(input)})),rates},null,2)+"\n");
