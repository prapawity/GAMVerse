import assert from "node:assert/strict";
import test, { after } from "node:test";
import { AccessToken } from "livekit-server-sdk";
import type { HttpRequest, HttpResponse } from "../http/middleware.js";

// Only query answers and signing are replaced. This test never connects to a database or media server.
process.env.PGDATABASE = "spotlight-session-test";
process.env.LIVEKIT_URL = "ws://media.test";
process.env.LIVEKIT_API_KEY = "test-key";
process.env.LIVEKIT_API_SECRET = "test-only-signing-key-long-enough";
const { database, closeDatabase } = await import("../infra/db.js");
const { OfficeRoom } = await import("../offices/OfficeRoom.js");
const { Spotlight } = await import("../offices/spotlight.js");
const { spotlightTokenEndpoint } = await import("./spotlightEndpoint.js");
const { mediaAudience } = await import("../media/service.js");
after(async () => {
  await closeDatabase();
});
test("a sign-out committed while a spotlight token is minted prevents returning that token", async (t) => {
  let revoked = false;
  t.mock.method(database!, "query", async (sql: string) => {
    if (sql.includes("FROM app_sessions"))
      return {
        rows: revoked
          ? []
          : [
              {
                username: "ann",
                nickname: null,
                is_maintainer: false,
                character_id: null,
                created_at: new Date(),
                expires_at: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
              },
            ],
      };
    if (sql.includes("SELECT offices.owner_username")) return { rows: [{ owner_username: "ann", membership_role: "owner" }] };
    return { rows: [] };
  });
  const spotlight = new Spotlight("office", { role: async () => "owner", revoke: async () => {}, changed: () => {} });
  t.mock.method(OfficeRoom, "getSpotlight", () => spotlight);
  t.mock.method(mediaAudience, "watch", () => {});
  t.mock.method(AccessToken.prototype, "toJwt", async () => {
    revoked = true;
    return "must-not-return";
  });
  let status = 200,
    body: unknown;
  const request = {
    header: (name: string) => (name === "cookie" ? "gv_session=session-token" : undefined),
    body: { officeId: "office" },
  } as unknown as HttpRequest;
  const response = {
    status: (code: number) => {
      status = code;
      return response;
    },
    json: (value: unknown) => {
      body = value;
    },
  } as unknown as HttpResponse;
  await spotlightTokenEndpoint(request, response);
  assert.equal(status, 403);
  assert.deepEqual(body, { error: "Spotlight access denied." });
});
