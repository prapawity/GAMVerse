import assert from "node:assert/strict";
import test from "node:test";
import { TRANSPORTERS, isCreatureMount } from "@gammyverse/shared";
import { creatureFrameBoxes, creatureParts, creaturePhase, creaturePose, creatureSaddleOffsetM, idleCreaturePhase } from "./creatureMotion";
import { posedPoint } from "./creatureTransforms";

test("all creature mounts breathe and turn their heads at rest with planted feet", () => {
  for (const { id } of TRANSPORTERS.filter(t => isCreatureMount(t.id))) {
    const still = creaturePose(id, 0, false), breath = creaturePose(id, 0.25, false);
    assert.deepEqual(Object.keys(still.joints).sort(), creatureParts(id).map(part => part.joint).sort(), id);
    assert.notDeepEqual(still.joints.head, breath.joints.head, id);
    assert.notDeepEqual(still.joints.tail, breath.joints.tail, id);
    assert.ok(breath.saddleM > 0);
    for (const joint of Object.keys(still.joints).filter(name => name.endsWith("Foot"))) {
      assert.deepEqual(still.joints[joint], breath.joints[joint], id);
    }
  }
});

test("Pegasus carries all leg joints with its body while airborne and landing", () => {
  for(const moving of [true,false])for(const flight of [.25,.5,1]) {
    const ground=creaturePose("mount-pegasus",0,moving,0), airborne=creaturePose("mount-pegasus",0,moving,flight);
    for(const [key,transform] of Object.entries(ground.joints)) {
      if(key === "head" || key === "tail" || key.startsWith("wing"))continue;
      assert.ok(Math.abs(airborne.joints[key]!.position[1]-transform.position[1]-flight*.65)<1e-6,key);
    }
  }
});

test("a running stride sweeps every foot forward, plants it and flexes the knee without disconnecting the leg", () => {
  for (const { id } of TRANSPORTERS.filter(t => isCreatureMount(t.id))) {
    const feet = creatureParts(id).filter(part => part.joint.endsWith("Foot"));
    assert.equal(feet.length, ["mount-raptor", "mount-ostrich", "mount-rex"].includes(id) ? 2 : 4, id);
    const steps = Array.from({ length: 24 }, (_, frame) => creaturePose(id, frame / 24, true));
    for (const { joint, boxes } of feet) {
      const name = joint.slice(0, -4), z = boxes[0]![2] - 0.04;
      const path = steps.map(({ joints }) => {
        const knee = [0, 0.35, z] as const, ankle = [0, 0.09, z] as const;
        const shin = joints[name + "Shin"]!;
        const hipEnd = posedPoint(joints[name]!, knee), shinEnd = posedPoint(shin, ankle);
        const shinStart = posedPoint(shin, knee), foot = posedPoint(joints[joint]!, ankle);
        assert.ok(Math.hypot(hipEnd[1] - shinStart[1], hipEnd[2] - shinStart[2]) < 1e-6, id);
        assert.ok(Math.hypot(foot[1] - shinEnd[1], foot[2] - shinEnd[2]) < 1e-6, id);
        return foot;
      });
      const height = path.map(p => p[1]), reach = path.map(p => p[2]);
      assert.ok(Math.abs(Math.min(...height) - 0.09) < 1e-6 && Math.max(...height) > 0.2, id);
      assert.ok(Math.max(...reach) - Math.min(...reach) > 0.32, id);
    }
  }
});

test("the 2D raster and 3D rig share a moving seat and distinct poses", () => {
  for (const { id } of TRANSPORTERS.filter(t => isCreatureMount(t.id))) {
    const frames = new Set<string>();
    for (let i = 0; i < 12; i++) {
      const phase = i / 12, pose = creaturePose(id, phase, true);
      const seat = posedPoint(pose.joints.body!, [0, 1.045, -0.2]);
      assert.ok(Math.abs(seat[1] - 1.045 - creatureSaddleOffsetM(id, phase, true)) < 1e-6);
      const boxes = creatureFrameBoxes(id, phase, true);
      assert.ok(boxes.every(box => box[1] >= 0 && box.slice(0, 6).every(Number.isFinite)), id);
      frames.add(JSON.stringify(boxes));
    }
    assert.equal(frames.size, 12, id);
  }
});

test("run cadence follows distance, caps position corrections and offsets idle animals", () => {
  const phase = (distance: number) => creaturePhase("mount-horse", 0, distance, 0.1, true);
  assert.equal(phase(0), 0);
  assert.ok(phase(0.2) > phase(0.1));
  assert.ok(phase(1000) < 0.3);
  assert.notEqual(idleCreaturePhase("stop1", 0), idleCreaturePhase("stop2", 0));
});
