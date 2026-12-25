import assert from "node:assert/strict";
import test from "node:test";
import { receivedCount } from "./voiceRoomSdk";

type Entry = { type: string } & Record<string, unknown>;
const report = (...entries: Entry[]) => new Map(entries.map((entry, index) => [String(index), entry])) as unknown as RTCStatsReport;
const sent = { type: "outbound-rtp", bytesSent: 900 };
/** Which of its numbers each browser fills in, as its own source or documentation says. */
const BROWSERS: Record<string, (arrived: number) => Entry[]> = {
  "transport and pair, as Chrome counts": arrived => [sent, { type: "transport", bytesReceived: 100 + arrived, packetsReceived: 3 }, { type: "candidate-pair", bytesReceived: 100, responsesReceived: 2, requestsReceived: 1 }],
  "only the pair, as Firefox counts": arrived => [sent, { type: "candidate-pair", bytesReceived: 100 + arrived }],
  "only the answers on the pair": arrived => [sent, { type: "candidate-pair", responsesReceived: 2 + arrived }],
  "only the transport": arrived => [sent, { type: "transport", packetsReceived: 2 + arrived }],
};
for (const [name, browser] of Object.entries(BROWSERS)) test(`what arrives is counted: ${name}`, () => {
  const before = receivedCount([report(...browser(0)), report()]);
  assert.ok(before !== null && before > 0); assert.equal(receivedCount([report(...browser(0)), report()]), before, "what is sent does not count"); assert.ok(receivedCount([report(...browser(1)), report()])! > before);
});
test("a browser that counts in none of these places is unknown, not silent; a true zero is a number", () => {
  assert.equal(receivedCount([report(sent, { type: "candidate-pair" })]), null); assert.equal(receivedCount([]), null);
  assert.equal(receivedCount([report({ type: "transport", bytesReceived: 0 })]), 0);
});
