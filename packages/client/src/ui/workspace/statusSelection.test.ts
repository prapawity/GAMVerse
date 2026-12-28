import assert from "node:assert/strict";
import test from "node:test";
import type { UserStatus } from "@gammyverse/shared";
import { StatusSelection } from "./statusSelection";

const flush = () => new Promise<void>(resolve => setImmediate(resolve));
function setup() {
  let context: string | null = "office/session", visits = 0, cancellations = 0, failures = 0, reachable = true;
  const saves: UserStatus[] = [], saved: UserStatus[] = [], finish: ((saved: boolean) => void)[] = [];
  const action = new StatusSelection({ context: () => context, save: status => { saves.push(status); return new Promise(resolve => finish.push(resolve)); }, saved: status => saved.push(status), visitRestroom: () => { visits++; return reachable; }, cancelRestroom: () => { cancellations++; }, visitFailed: () => { failures++; } });
  return { action, saves, saved, finish, visits: () => visits, cancellations: () => cancellations, failures: () => failures, context: (key: string | null) => { context = key; }, unreachable: () => { reachable = false; } };
}

test("restroom travel waits for a successful matching status acknowledgement", async () => {
  const h=setup(), pending=h.action.select("toilet");
  await flush();
  assert.deepEqual(h.saves,["toilet"]);assert.equal(h.visits(),0);
  h.finish.shift()!(true);assert.equal(await pending,true);
  assert.deepEqual(h.saved,["toilet"]);assert.equal(h.visits(),1);
});

test("failed saves never start travel or announce success", async () => {
  const h=setup(), pending=h.action.select("toilet");await flush();h.finish.shift()!(false);
  assert.equal(await pending,false);assert.equal(h.visits(),0);assert.deepEqual(h.saved,[]);
});

test("a newer selection queues behind the current save and suppresses a late restroom trip", async () => {
  const h=setup(), old=h.action.select("toilet");await flush();
  const next=h.action.select("away");assert.equal(h.cancellations(),1);
  h.finish.shift()!(true);await flush();assert.equal(await old,false);
  assert.deepEqual(h.saves,["toilet","away"]);assert.equal(h.visits(),0);
  h.finish.shift()!(true);assert.equal(await next,true);assert.deepEqual(h.saved,["away"]);
});

test("office changes, disconnects and unmount invalidate pending restroom selections", async () => {
  for(const invalidation of ["office", "disconnect", "unmount"]) {
    const h=setup(), pending=h.action.select("toilet");await flush();
    if(invalidation==="office")h.context("other/session");else if(invalidation==="disconnect")h.context(null);else h.action.invalidate();
    h.finish.shift()!(true);assert.equal(await pending,false);assert.equal(h.visits(),0);assert.deepEqual(h.saved,[]);
  }
});

test("Back soon is independent and a route that cannot start has explicit feedback", async () => {
  const h=setup(), brief=h.action.select("back-soon");await flush();h.finish.shift()!(true);await brief;assert.equal(h.visits(),0);
  h.unreachable();const restroom=h.action.select("toilet");await flush();h.finish.shift()!(true);await restroom;
  assert.equal(h.failures(),1);
});
