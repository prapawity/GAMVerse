import assert from "node:assert/strict";
import test from "node:test";
import { MeetingRecordingConsent } from "./meetingRecording.js";

const ZONE = "meeting-1"; const REQUEST = "request-0000-0000-0001";
function fixture(names = ["host", "bob", "carol"]) {
  const sent: { to: string; status: string; message?: string }[] = []; const asked: string[] = [];
  const consent = new MeetingRecordingConsent(() => names.map(name => ({ sessionId: name, displayName: name })),
    (to, event, payload) => { if (event === "meeting-recording-consent-request") asked.push(to); if (event === "meeting-recording-state") sent.push({ to, ...(payload as { status: string; message?: string }) }); });
  const statuses = (to: string) => sent.filter(item => item.to === to).map(item => item.status);
  const record = () => {
    consent.request("host", ZONE, REQUEST, 0);
    for (const name of names.slice(1)) consent.consent(name, ZONE, REQUEST, true);
    assert.equal(consent.started("host", ZONE, REQUEST), true); sent.length = 0;
  };
  return { consent, sent, asked, statuses, record };
}

test("a participant who leaves does not end the recording", () => {
  const { consent, sent, record, statuses } = fixture(); record();
  consent.left("bob", ZONE); consent.disconnect("carol");
  assert.deepEqual(sent, []);
  assert.equal(consent.stop("host", ZONE, REQUEST), true);
  assert.deepEqual(statuses("host"), ["stopped"]);
  consent.dispose();
});

test("a newcomer ends the recording and everybody is told why; somebody who agreed before may come back", () => {
  const { consent, sent, record, statuses } = fixture(); record();
  consent.left("bob", ZONE); consent.arrived("bob", ZONE, "bob");
  assert.equal(sent.length, 0);
  consent.arrived("dave", ZONE, "dave");
  assert.deepEqual(statuses("host"), ["cancelled"]); assert.deepEqual(statuses("bob"), ["cancelled"]);
  assert.match(sent[0]!.message ?? "", /Somebody new entered/);
  consent.dispose();
});

test("the recording ends when the person who records leaves", () => {
  const { consent, record, statuses } = fixture(); record();
  consent.left("host", ZONE);
  assert.deepEqual(statuses("bob"), ["stopped"]);
  consent.dispose();
});

test("a person who leaves without answering no longer blocks the others, but nobody else's answer is assumed", () => {
  const { consent, statuses } = fixture();
  consent.request("host", ZONE, REQUEST, 0); consent.consent("bob", ZONE, REQUEST, true);
  assert.equal(consent.started("host", ZONE, REQUEST), false);
  consent.left("carol", ZONE);
  assert.equal(statuses("host").at(-1), "approved");
  assert.equal(consent.started("host", ZONE, REQUEST), true);
  consent.dispose();
});

test("somebody who comes back is told that the room is being recorded, a stranger is not", () => {
  const { consent, sent, record, statuses } = fixture(); record();
  consent.left("bob", ZONE); consent.arrived("bob", ZONE, "bob");
  consent.report("bob", ZONE, "asked"); consent.report("dave", ZONE, "asked");
  assert.deepEqual(statuses("bob"), ["none", "recording"]); assert.deepEqual(statuses("dave"), ["none"]);
  consent.dispose();
});

test("the person who records and missed the end during a lost connection learns it on return, so nobody is recorded without consent", () => {
  const { consent, sent, record, statuses } = fixture(); record();
  consent.report("host", ZONE, REQUEST);
  assert.deepEqual(statuses("host"), ["recording"], "a recording that goes on is not called off");
  consent.arrived("dave", ZONE, "dave"); sent.length = 0;
  consent.report("host", ZONE, REQUEST);
  assert.deepEqual(statuses("host"), ["none"]);
  consent.dispose();
});

test("a question or an approval that was missed during a lost connection is repeated on return", () => {
  const { consent, sent, asked, statuses } = fixture(["host", "bob"]);
  consent.request("host", ZONE, REQUEST, 0); asked.length = 0;
  consent.report("bob", ZONE, "asked"); assert.deepEqual(asked, ["bob"]);
  consent.consent("bob", ZONE, REQUEST, true); sent.length = 0; asked.length = 0;
  consent.report("host", ZONE, REQUEST); assert.deepEqual(statuses("host"), ["approved"]);
  consent.report("bob", ZONE, "asked"); assert.deepEqual(asked, []);
  consent.dispose();
});
