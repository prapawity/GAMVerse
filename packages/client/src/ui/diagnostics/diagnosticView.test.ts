import assert from "node:assert/strict";
import test from "node:test";
import { SERVER_DIAGNOSTIC_CODES, type DiagnosticItem } from "@gammyverse/shared";
import { plainWords, sayer } from "../words/words";
import { diagnosticEvent, diagnosticPage, DIAGNOSTIC_SOURCES, measurements } from "./diagnosticView";

const th = sayer("th"), en = sayer("en");

test("every server event and service has a readable name in both languages", () => {
  for (const code of SERVER_DIAGNOSTIC_CODES) {
    assert.match(diagnosticEvent(th, code), /[ก-ฮ]/);
    assert.doesNotMatch(diagnosticEvent(en, code), /[_ก-ฮ]/);
  }
  for (const key of Object.values(DIAGNOSTIC_SOURCES)) {
    assert.match(th(key), /[ก-ฮ]/);
    assert.match(en(key), /[A-Za-z]/);
  }
});

test("diagnostic measurements keep zero, units and codes and never invent a measurement", () => {
  assert.deepEqual(measurements(th, { cpuPercent: 90.836, durationMs: 0 }), ["ใช้ซีพียู 90.84%", "ระยะเวลา 0 มิลลิวินาที"]);
  assert.deepEqual(measurements(en, { durationMs: 5123, count: 0, closeCode: 1006 }), ["Duration 5,123 ms", "Count 0", "Close code 1006"]);
  assert.deepEqual(measurements(th, { durationMs: NaN, serverEvent: "sample" }).map(plainWords), ["ไม่มีค่าที่วัดได้"]);
});

test("the server cursor, page count and local filters stay separate in both languages", () => {
  const items = Array.from({ length: 13 }, (_, index): DiagnosticItem => ({
    id: String(index), occurredAt: "2026-01-07T12:00:00Z", source: index % 2 ? "realtime" : "api",
    officeId: index === 10 ? null : "ID-" + index, code: index === 11 ? "server_error" : "cpu_peak", metrics: {},
  }));
  const read = (source: string, event: string, office: string, say = th) =>
    diagnosticPage(items, 6, 1, { source, event, office }, say("diag.shared"));
  assert.deepEqual(read("api", "cpu_peak", "ระบบ"), { visible: [items[10]], count: 3, pages: 2, firstPage: 6, page: 7 });
  assert.deepEqual(read("", "", "lobby", en).visible, [items[10]]);
  assert.deepEqual(read("realtime", "", " id-1 ").visible, [items[11]]);
  assert.deepEqual(read("", "server_error", "id-12").visible, []);
  assert.deepEqual(read("", "", "id-5").visible, []);
});
