import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PLAIN_WORDS } from "../entry/plainRequest";
import { rangeText, readCollection } from "./lobbyCollection";

Object.assign(globalThis, { React });
const query = { search: " tea ", page: 2, extra: "" };
const answering = (answer: Response, urls: string[] = []) => ({ fetcher: (async (url: string) => { urls.push(url); return answer; }) as typeof fetch });

test("a page of a list is read, and program text of a server that is away never comes out", async () => {
  const urls: string[] = [];
  assert.deepEqual(await readCollection("/offices", "offices", query, answering(Response.json({ offices: [{ id: "a" }], total: 13 }), urls)), { items: [{ id: "a" }], total: 13 });
  assert.deepEqual(urls, ["/offices?search=tea&page=2&pageSize=12"]);
  await assert.rejects(readCollection("/offices", "offices", query, answering(new Response("<html>", { status: 502 }))), { message: PLAIN_WORDS.away });
  await assert.rejects(readCollection("/offices", "offices", query, answering(Response.json({}))), /Could not load this list/);
});

test("a number that is not known is never shown as 0", async () => {
  assert.equal(rangeText({ page: 1, total: null, loading: false }), "Not known right now");
  assert.equal(rangeText({ page: 1, total: null, loading: true }), "Loading…");
  assert.equal(rangeText({ page: 1, total: 0, loading: false }), "0 results");
  assert.equal(rangeText({ page: 2, total: 13, loading: true }), "13–13 of 13");
  const { CountChip, LobbyCollectionFeedback } = await import("./LobbyCollectionControls");
  assert.equal(renderToStaticMarkup(React.createElement(CountChip, { total: null })), "");
  assert.match(renderToStaticMarkup(React.createElement(CountChip, { total: 0 })), />0</);
  const feedback = (known: boolean) => renderToStaticMarkup(React.createElement(LobbyCollectionFeedback, { loading: false, error: PLAIN_WORDS.away, known, retry() {} }));
  assert.match(feedback(false), /Nothing is lost.*Trying again by itself.*Try again/);
  assert.match(feedback(true), /The list below is from before/);
});
