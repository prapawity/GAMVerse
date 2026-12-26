import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CompactBookingConfirmation, CompactBookingFooter, revealBookingConfirmation } from "./CompactBookingPlan";
import assert from "node:assert/strict";
import test from "node:test";
import { compactBookingOrder, panelEntry, phoneRoomsEntry } from "./roomEntry";
import { isFree } from "./roomTimes";
import type { Place } from "./frameState";
// The workspace test command runs TSX with the shared package's classic JSX transform.
Object.assign(globalThis, { React });

const paired: Place[] = [{id:"team-1",name:"Team 01 · Sales",kind:"team",teamNumber:1}];
const legacy: Place[] = [{id:"team-1",name:"Sales",kind:"team"}];
test("only a paired village on a phone gets a leading menu entry into walking", () => {
  assert.equal(phoneRoomsEntry(true,paired),"walk");
  assert.equal(phoneRoomsEntry(true,legacy),"book");
  assert.equal(phoneRoomsEntry(false,paired),null);
  assert.equal(phoneRoomsEntry(false,legacy),null);
});
test("the menu can request walking while the next ordinary opening returns to booking", () => {
  assert.deepEqual(panelEntry("rooms","walk"),{panel:"rooms",roomsStart:"walk"});
  assert.deepEqual(panelEntry("rooms"),{panel:"rooms",roomsStart:"book"});
  assert.deepEqual(panelEntry("today","walk"),{panel:"today",roomsStart:"book"});
  assert.deepEqual(panelEntry(null),{panel:null,roomsStart:"book"});
});

test("only narrow paired offices show a single-room plan with team rooms first and every shared room retained", () => {
  const places: Place[] = [
    {id:"team-10-table",name:"People",kind:"meeting",teamNumber:10},
    {id:"team-1-table",name:"Engineering",kind:"meeting",teamNumber:1},
  ];
  const rooms = [
    {id:"whale",name:"Whale",seats:8,taken:[]},
    {id:"team-10-table",name:"People",seats:14,taken:[{fromMs:100,toMs:200}]},
    {id:"team-1-table",name:"Engineering",seats:14,taken:[]},
    {id:"lotus",name:"Lotus",seats:6,taken:[]},
  ];
  assert.equal(compactBookingOrder(rooms,places,false),null);
  assert.equal(compactBookingOrder(rooms,legacy,true),null);
  const ordered = compactBookingOrder(rooms,places,true)!;
  assert.deepEqual(ordered.map(room=>room.id),["team-1-table","team-10-table","whale","lotus"]);
  const selected = ordered.find(room=>room.id==="team-10-table")!;
  assert.equal(selected.seats,14);
  assert.equal(selected.taken,rooms[1].taken);
  assert.equal(isFree(selected,{fromMs:150,toMs:250}),false,"selecting the compact plan must not lose a clash");
  assert.deepEqual(rooms.map(room=>room.id),["whale","team-10-table","team-1-table","lotus"]);
});


test("compact booking success keeps the actual shared-room name and date in a readable status card and footer", () => {
  for (const name of ["Whale", "A very long shared meeting room"]) {
    const done = { id:"b1",room:"whale",title:"Review",place:name,fromMs:100,toMs:200,mine:true };
    const body = renderToStaticMarkup(React.createElement(CompactBookingConfirmation,{done,day:"Tue 29 Dec",time:"10:00 to 11:00"}));
    assert.ok(body.includes(name));assert.ok(body.includes("Tue 29 Dec 10:00 to 11:00"));assert.ok(body.includes('role="status"'));
    const footer = renderToStaticMarkup(React.createElement(CompactBookingFooter,{confirmed:true,room:`Booked · ${name}`,time:"Tue 29 Dec 10:00–11:00",timeIsSpan:false,children:"My bookings"}));
    assert.ok(footer.includes(name));assert.ok(footer.includes("Tue 29 Dec 10:00–11:00"));assert.ok(footer.includes("is-confirmed"));
    assert.ok(!footer.includes("Selected room"));
  }
});

test("booking confirmation scrolls only its panel body and focuses without scrolling ancestors", () => {
  const ancestor = {scrollTop:17}, focused:unknown[]=[];
  const body={scrollTop:40,getBoundingClientRect:()=>({top:100})};
  const card={
    focus:(options:unknown)=>focused.push(options),
    closest:(selector:string)=>{assert.equal(selector,".k-panel-body");return body;},
    getBoundingClientRect:()=>({top:160}),
    scrollIntoView:()=>{throw Error("must not scroll ancestors");},
  };
  revealBookingConfirmation(card as unknown as HTMLElement);
  assert.equal(body.scrollTop,100);
  assert.equal(ancestor.scrollTop,17);
  assert.deepEqual(focused,[{preventScroll:true}]);
  revealBookingConfirmation(null);
});
