import assert from "node:assert/strict";
import { test } from "node:test";
import { ART_VOXELS_PER_M, CAST, ORIGINAL_HEROES, ORIGINAL_HERO_GUILDS, SUPPLIED_HEROES, SUPPLIED_ACTIONS, characterLook } from "@gammyverse/shared";
import { HEROES } from "./heroAvatars";
import { SIGNATURE_MOVE_NAMES } from "./signatureMoveNames";

/** Words from the moves of other people's series, which the first characters were made after. */
const BORROWED = /rasengan|kamehameha|chidori|amaterasu|masenko|getsuga|titan|breathing|gum-gum|galick|senbonzakura|jambe|destructo|solar|hollow|thunder spear/i;

test("everybody of the cast has a signature move with a name of their own", () => {
  const ids = Object.keys({ ...CAST, ...ORIGINAL_HEROES, ...SUPPLIED_HEROES }).sort();
  assert.deepEqual(Object.keys(HEROES).sort(), ids);
  assert.deepEqual(Object.keys(SIGNATURE_MOVE_NAMES).sort(), ids);
  for (const id of ids) {
    assert.equal(HEROES[id]!.move, SIGNATURE_MOVE_NAMES[id], id);
    if (!id.startsWith("character-supplied-")) assert.doesNotMatch(HEROES[id]!.move, BORROWED);
  }
  const originalNames = Object.entries(SIGNATURE_MOVE_NAMES).filter(([id]) => !id.startsWith("character-supplied-")).map(([, name]) => name);
  assert.equal(new Set(originalNames).size, originalNames.length, "original names stay distinct");
});

test("all supplied actions have labelled looping moves and matching active effects in both views", async () => {
  const { suppliedSignatureEffect } = await import("../world/map2d/suppliedSignatureEffect");
  const { sequenceFor, signatureFrame, posesOf, cuesOf } = await import("./signatures/timeline");
  const poses = new Set<string>(), paths = new Set<string>();
  assert.equal(Object.keys(SUPPLIED_ACTIONS).length, 130);
  for (const [id, action] of Object.entries(SUPPLIED_ACTIONS)) {
    assert.equal(SIGNATURE_MOVE_NAMES[id], action);
    const hero = HEROES[id]!;
    const sequence = sequenceFor(id)!;
    assert.ok(sequence.layers.length >= 4, id);
    assert.ok(sequence.poses.length >= 4, id);
    for (const keys of [posesOf(sequence), ...sequence.layers.map(layer => cuesOf(layer, sequence))]) {
      assert.ok(keys.every(([t], i) => t >= 0 && t <= 3 && (!i || t > keys[i-1]![0])), id);
    }
    poses.add(JSON.stringify(sequence.poses.map(p => p.slice(1))));
    paths.add(JSON.stringify(sequence.layers.map(([, , , ...keys]) => keys)));
    assert.equal(Object.keys(hero.fx).length, sequence.layers.length);
    for (const fx of Object.values(hero.fx)) assert.ok(fx!.boxes.length > 0, id);
    assert.deepEqual(signatureFrame(id, 0), signatureFrame(id, 3));
    assert.notDeepEqual(signatureFrame(id, 1.4)?.pose, signatureFrame(id, 0)?.pose, id);
    const front = suppliedSignatureEffect(id, 1.4, 0)!;
    assert.ok(front?.every(p => [p.x,p.y,p.w,p.h].every(Number.isFinite)), id);
    assert.notDeepEqual(front, suppliedSignatureEffect(id, 1.4, Math.PI/2), id);
    assert.ok(suppliedSignatureEffect(id, 1.4), id);
    assert.equal(suppliedSignatureEffect(id, 0), undefined);
    for (const track of hero.dance()) {
      assert.equal(track.times[0], 0);
      assert.equal(track.times.at(-1), 3);
      const size = track.getValueSize();
      assert.deepEqual(Array.from(track.values.slice(0, size)), Array.from(track.values.slice(-size)), id + " loops");
      assert.ok(Array.from(track.values).every(Number.isFinite), id);
    }
  }
  assert.equal(poses.size, 130);
  assert.equal(paths.size, 130);
});
test("nine original guilds offer ten distinct figures and looping signature animations each", () => {
  assert.equal(ORIGINAL_HERO_GUILDS.length, 9);
  const names = new Set<string>(), looks = new Set<string>(), animations = new Set<string>();
  for (const [, guild] of ORIGINAL_HERO_GUILDS) {
    assert.equal(Object.keys(guild).length, 10);
    for (const [id, member] of Object.entries(guild)) {
      assert.equal(characterLook(id), member.look, id);
      names.add(member.name);
      looks.add(JSON.stringify(member.look));
      const tracks = HEROES[id]!.dance();
      animations.add(JSON.stringify(tracks.map(track => Array.from(track.values))));
      assert.ok(tracks.length >= 8, id);
      for (const track of tracks) {
        assert.ok(Array.from(track.values).every(Number.isFinite), id + track.name);
        assert.equal(track.times[0], 0, id + track.name);
        assert.equal(track.times[track.times.length - 1], 3, id + track.name);
        const size = track.getValueSize();
        assert.deepEqual(Array.from(track.values.slice(0, size)), Array.from(track.values.slice(-size)), id + track.name + " resets for a seamless loop");
      }
    }
  }
  assert.equal(names.size, 90);
  assert.equal(looks.size, 90);
  assert.equal(animations.size, 90);
});

test("original guild effects have distinct 3D silhouettes", async () => {
  const { originalHeroEffectBoxes } = await import("./originalHeroGeometry");
  const shapes = new Set<string>();
  for (let guild = 0; guild < 9; guild++) {
    const boxes = originalHeroEffectBoxes(guild, 0, "#ffffff");
    assert.equal(boxes.length, 16);
    shapes.add(JSON.stringify(boxes));
    for (const box of boxes) assert.ok(box.slice(0, 6).every(value => typeof value === "number" && Number.isFinite(value)));
  }
  assert.equal(shapes.size, 9);
});

test("side steps, flurries and a held stance have different footwork in both views", async () => {
  const { signatureFrame, posesOf, sequenceFor } = await import("./signatures/timeline");
  const positions = (key:string) => {
    const id="character-supplied-"+key;
    const keys=posesOf(sequenceFor(id)!);
    const track=HEROES[id]!.dance().find(track=>track.name==="body.position")!;
    return Array.from({length:54},(_,i)=>{
      const t=i/18;
      const x=signatureFrame(id,t)!.pose.body!.shift![0]/ART_VOXELS_PER_M;
      const k=track.times.findIndex(time=>Math.abs(time-t)<1e-5);
      if (k>=0) assert.ok(Math.abs(x-track.values[k*3]!)<1e-5,id);
      assert.ok(keys.some(key=>key[12]),id);
      return x;
    });
  };
  const dash=positions("06-03"), palms=positions("02-06"), calm=positions("06-05");
  assert.ok(dash[17]! < -.3 && dash[21]! > .4);
  assert.ok(palms.filter((x,i)=>i && x*palms[i-1]!<0).length>=8);
  assert.ok(calm.slice(19,34).every(x=>x===0));
});

test("the third sword follows the face throughout the spinning cut", async () => {
  const { sequenceFor, cuesOf, signatureFrame, attachmentPoint, sample } = await import("./signatures/timeline");
  const { anchorOf } = await import("./signatures/sequence");
  const id="character-supplied-11-02", sequence=sequenceFor(id)!;
  const swords=sequence.layers.filter(layer=>layer[0]==="sword");
  assert.deepEqual(swords.map(layer=>anchorOf(layer)?.side),["R","L","mouth"]);
  const path=cuesOf(swords[2]!,sequence);
  for(const tick of [9,21,28,34,40]) {
    const t=tick/18;
    const point=attachmentPoint(signatureFrame(id,t)!.pose,"mouth");
    const cue=sample(path,t,10);
    assert.ok(cue[4]!>0 && point.every((v,i)=>Math.abs(v-cue[i+1]!)<1e-5));
  }
});

test("the east-facing sprite and its right-hand orb mirror together", async () => {
  const { suppliedSignatureEffect } = await import("../world/map2d/suppliedSignatureEffect");
  const id = "character-supplied-02-01";
  const orb = (rotation: number) => suppliedSignatureEffect(id, 0.75, rotation)!.filter(p => p.colour === "#61c8ff");
  const east = orb(Math.PI/2), west = orb(-Math.PI/2);
  assert.ok(east.length && west.length);
  // The casting arm is on the near side in both mirrored side views.
  for (const side of [east, west]) assert.ok(side.every(block => block.depth > 0));
  assert.ok(east.every(block => block.x > 0) && west.every(block => block.x < 0));
});

test("a full body spin settles without unwinding during recovery", async () => {
  const { posesOf, sequenceFor } = await import("./signatures/timeline");
  for (const key of ["06-01", "06-08", "09-04"]) {
    const poses = posesOf(sequenceFor("character-supplied-" + key)!);
    assert.ok(Math.abs(poses.at(-1)![4] - Math.PI*2) < 1e-6);
    assert.ok(poses.every((p,i) => !i || Math.abs(p[4]-poses[i-1]![4]) <= Math.PI));
  }
});

test("equipment is distinct, including both hands, a full bicycle and all six stones", async () => {
  const { sequenceFor } = await import("./signatures/timeline");
  const { suppliedMoveGeometry } = await import("./suppliedMoveGeometry");
  const forms = (key: string) => sequenceFor("character-supplied-" + key)!.layers.map(layer => layer[0]);
  assert.equal(forms("01-05").filter(form => form === "tonfa").length, 2);
  assert.equal(forms("06-04").filter(form => form === "sword").length, 2);
  assert.ok(forms("05-04").includes("hammer") && forms("05-04").includes("nail"));
  assert.ok(forms("08-08").includes("bicycle"));
  assert.ok(forms("09-04").includes("gear"));
  const glove = sequenceFor("character-supplied-10-10")!.layers.find(layer => layer[0] === "gemGlove")!;
  const stones = suppliedMoveGeometry(glove).filter(box => box[3] < .07 || box[3] === .085);
  assert.equal(new Set(stones.map(box => box[6])).size, 6);
});

test("the chain ends at the flail through the swing and the thrown shield returns to the palm", async () => {
  const { sequenceFor, cuesOf, sample, attachmentPoint, signatureFrame } = await import("./signatures/timeline");
  const { anchorOf } = await import("./signatures/sequence");
  const { moved, placementOf } = await import("@gammyverse/shared");
  const seq = sequenceFor("character-supplied-06-09")!;
  const chain = seq.layers.find(layer => layer[0] === "chain" && anchorOf(layer))!;
  const ball = seq.layers.find(layer => layer[0] === "flail")!;
  for (const [t,x,y,z,width,rx,ry,,,length] of cuesOf(chain,seq)) {
    if (!width) continue;
    const tip = moved(placementOf({ turn:[rx!,ry!,0], shift:[x,y,z] },[0,0,0]), [0,0,length!]);
    const target = sample(cuesOf(ball,seq),t,10);
    assert.ok(tip.every((value,i) => Math.abs(value-target[i+1]!)<1e-6));
  }
  const id = "character-supplied-10-03", shield = sequenceFor(id)!;
  const path = cuesOf(shield.layers.find(layer => layer[0] === "starShield")!,shield);
  for(const tick of [9, 28, 48]) {
    const t = tick/18;
    const hand = attachmentPoint(signatureFrame(id,t)!.pose, "R");
    const point = sample(path,t,10);
    const distance = Math.hypot(...hand.map((v,i)=>v-point[i+1]!));
    assert.ok(tick===28 ? distance>1 : distance<1e-5);
  }
});
