import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import test from "node:test";
import { OfficeTransport, countMessagesAsLife } from "./officeTransport.js";

test("a line that brings a message is alive although the ping is not answered yet", () => {
  const line = Object.assign(new EventEmitter(), { pingCount: 2 });
  countMessagesAsLife(line);
  line.emit("message");
  assert.equal(line.pingCount, 0);
});

test("every new line of the transport is watched", async () => {
  const transport = new OfficeTransport();
  await new Promise<void>(resolve => transport.listen(0, "127.0.0.1", undefined, resolve));
  const { port } = (transport.server!.address() as { port: number });
  const seen = new Promise<EventEmitter & { pingCount: number }>(resolve => (transport as unknown as { wss: EventEmitter }).wss.on("connection", (line) => resolve(line)));
  const page = new WebSocket(`ws://127.0.0.1:${port}/x/y`);
  page.onerror = () => undefined;
  const line = await seen;
  line.pingCount = 2;
  line.emit("message", Buffer.from([0]), true);
  assert.equal(line.pingCount, 0);
  page.close();
  transport.shutdown();
});
