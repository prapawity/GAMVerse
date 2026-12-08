import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { KENNEY_CHARACTER_IDS, KENNEY_PET_IDS } from "@gammyverse/shared";
import { buildVoxelCharacter, buildVoxelPet, characterBoxes, characterOutfit, petBoxes } from "./voxelAvatars";
import { pickCharacterClips } from "../world/characterClips";

test("every preset character is a rigged 1.5 m voxel person that idles, walks, runs and sits", () => {
  for (const id of KENNEY_CHARACTER_IDS) {
    const { scene, animations } = buildVoxelCharacter(id);
    const clips = pickCharacterClips(animations);
    assert.ok(clips.idle && clips.walk && clips.run && clips.sit, id);
    const mesh = scene.getObjectByName("voxel-avatar") as THREE.SkinnedMesh;
    assert.ok(mesh?.isSkinnedMesh, id);
    const height = new THREE.Box3().setFromBufferAttribute(mesh.geometry.attributes.position as THREE.BufferAttribute).max.y;
    assert.ok(height > 1.35 && height < 1.8, `${id} is ${height} m`);
  }
});

test("walking swings the legs: the Walk clip animates both leg bones", () => {
  const { animations } = buildVoxelCharacter("character-female-a");
  const walk = animations.find((clip) => clip.name === "Walk")!;
  assert.ok(walk.tracks.some((track) => track.name === "legL.quaternion") && walk.tracks.some((track) => track.name === "legR.quaternion"));
});

test("presets look different from each other and stay stable per id", () => {
  assert.deepEqual(characterOutfit("character-male-a"), characterOutfit("character-male-a"));
  const looks = new Set(KENNEY_CHARACTER_IDS.map((id) => JSON.stringify(characterBoxes(id))));
  assert.ok(looks.size > KENNEY_CHARACTER_IDS.length * 0.8);
});

test("every pet builds with idle and walk clips", () => {
  for (const id of KENNEY_PET_IDS) {
    const { animations } = buildVoxelPet(id);
    const names = animations.map((clip) => clip.name.toLowerCase());
    assert.ok(names.includes("idle") && names.includes("walk"), id);
  }
});

test("each hero has its own signature move as its Dance clip, with effects hidden outside it", async () => {
  const { HEROES, FX_HIDDEN_SCALE } = await import("./heroAvatars");
  const ids = Object.keys(HEROES);
  assert.equal(ids.length, 82);
  for (const id of ids) {
    assert.ok((KENNEY_CHARACTER_IDS as readonly string[]).includes(id), id);
    const { scene, animations } = buildVoxelCharacter(id);
    const clips = pickCharacterClips(animations);
    assert.ok(clips.dance, `${id} dances`);
    const fx = scene.getObjectByName("fx1")!;
    assert.ok(fx && fx.scale.x === FX_HIDDEN_SCALE, `${id} effect starts hidden`);
    assert.ok(clips.dance!.tracks.some((t) => t.name === "fx1.scale" && Math.max(...t.values) >= 1), `${id} move shows its effect`);
    for (const clip of [clips.idle!, clips.walk!, clips.sit!]) {
      const hide = clip.tracks.find((t) => t.name === "fx1.scale")!;
      assert.ok(hide && Math.max(...hide.values) < FX_HIDDEN_SCALE * 2, `${id} ${clip.name} keeps the effect hidden`);
    }
    assert.ok(!characterBoxes(id).some(([, , , , , , colour]) => colour === "#8fe9ff"), "picker cards leave effects out");
  }
  assert.equal(new Set(ids.map((id) => HEROES[id]!.move)).size, ids.length, "every hero has a different move");
});

test("anime presets expose their characters and signature moves", async () => {
  const { HEROES } = await import("./heroAvatars");
  for (const [id, label, move] of [
    ["character-hero-kaze", "Naruto", "Rasengan"],
    ["character-hero-rocco", "Luffy", "Gum-Gum Gatling"],
    ["character-hero-sora", "Gojo", "Hollow Purple"],
    ["character-hero-ren", "Ichigo", "Getsuga Tensho"],
    ["character-anime-zoro", "Zoro", "Three-Sword Slash"],
    ["character-anime-sasuke", "Sasuke", "Chidori"],
    ["character-anime-sukuna", "Sukuna", "Dismantle"],
    ["character-anime-rukia", "Rukia", "White Moon Slash"],
    ["character-anime-tanjiro", "Tanjiro", "Water Breathing"],
    ["character-anime-nezuko", "Nezuko", "Demon Kick"],
    ["character-anime-saitama", "Saitama", "Serious Punch"],
    ["character-anime-genos", "Genos", "Incineration Cannon"],
    ["character-anime-goku", "Goku", "Kamehameha"],
    ["character-anime-vegeta", "Vegeta", "Galick Gun"],
  ]) {
    assert.ok(HEROES[id!]!.label.includes(label!));
    assert.equal(HEROES[id!]!.move, move);
    assert.ok(buildVoxelCharacter(id!).animations.some((clip) => clip.name === "Dance"));
  }
});

test("the picker has ten characters from each of eight series", async () => {
  const { HEROES } = await import("./heroAvatars");
  const groups = [
    ["Luffy", "Zoro", "Nami", "Sanji", "Robin", "Usopp", "Chopper", "Franky", "Brook", "Jinbe"],
    ["Naruto", "Sasuke", "Sakura", "Kakashi", "Hinata", "Itachi", "Gaara", "Minato", "Jiraiya", "Rock Lee"],
    ["Gojo", "Sukuna", "Yuji", "Megumi", "Nobara", "Yuta", "Maki", "Nanami", "Toji", "Mahito"],
    ["Ichigo", "Rukia", "Byakuya", "Renji", "Toshiro", "Kenpachi", "Uryu", "Orihime", "Aizen", "Yoruichi"],
    ["Tanjiro", "Nezuko", "Zenitsu", "Inosuke", "Rengoku", "Giyu", "Shinobu", "Mitsuri", "Tengen", "Muichiro"],
    ["Saitama", "Genos", "Tatsumaki", "Fubuki", "King", "Garou", "Mumen Rider", "Speed-o-Sound Sonic", "Bang", "Atomic Samurai"],
    ["Goku", "Vegeta", "Gohan", "Piccolo", "Krillin", "Trunks", "Bulma", "Frieza", "Android 18", "Cell"],
    ["Eren", "Mikasa", "Armin", "Levi", "Erwin", "Hange", "Attack Titan", "Colossal Titan", "Armored Titan", "Female Titan"],
  ];
  const labels = Object.values(HEROES).map((hero) => hero.label);
  for (const name of groups.flat()) assert.equal(labels.filter((label) => label === name).length, 1, name);
  assert.equal(new Set(groups.flat()).size, 80);
});

test("the three sample heroes include distinctive layered model details", async () => {
  const { sampleHeroDetails, isSamplePixelHero } = await import("./sampleHeroDetails");
  for (const id of ["character-hero-kaze", "character-hero-rocco", "character-hero-ren"]) {
    const details = sampleHeroDetails(id);
    assert.ok(isSamplePixelHero(id));
    assert.ok(details.length >= 6);
    const boxes = characterBoxes(id);
    for (const [x, y, z, w, h, d, color] of details) {
      assert.ok(boxes.some(box => box[0] === x && box[1] === y && box[2] === z && box[3] === w && box[4] === h && box[5] === d && box[6] === color));
    }
  }
  assert.equal(isSamplePixelHero("character-hero-sora"), false);
});

test("Zoro has three swords and a distinct two-handed slash", async () => {
  const { heroFor } = await import("./heroAvatars");
  const { ZORO_SWORDS } = await import("./zoroMove");
  const zoro = heroFor("character-anime-zoro")!;
  assert.equal(ZORO_SWORDS.filter(box => box[6] === "#dce6ed").length, 3);
  assert.deepEqual(new Set(ZORO_SWORDS.filter(box => box[6] === "#dce6ed").map(box => box[7])), new Set(["armL", "armR", "body"]));
  const tracks = zoro.dance();
  assert.ok(tracks.some(track => track.name === "armL.quaternion"));
  assert.ok(tracks.some(track => track.name === "armR.quaternion"));
  assert.notDeepEqual(tracks.map(track => Array.from(track.values)), heroFor("character-hero-ren")!.dance().map(track => Array.from(track.values)));
});

test("Goku, Tanjiro and Saitama use distinct signature clips and effects", async () => {
  const { heroFor } = await import("./heroAvatars");
  const ids = ["character-anime-goku", "character-anime-tanjiro", "character-anime-saitama"];
  const clips = ids.map(id => heroFor(id)!.dance());
  assert.equal(new Set(clips.map(clip => JSON.stringify(clip.map(track => Array.from(track.values))))).size, ids.length);
  assert.equal(new Set(ids.map(id => JSON.stringify(heroFor(id)!.fx))).size, ids.length);
  assert.notDeepEqual(clips[0]!.map(track => Array.from(track.values)), heroFor("character-hero-kaze")!.dance().map(track => Array.from(track.values)));
});

test("slayers have their own effects, poses, and recognizable equipment", async () => {
  const { heroFor } = await import("./heroAvatars");
  const ids = ["character-anime-zenitsu", "character-anime-inosuke", "character-anime-rengoku", "character-anime-shinobu", "character-anime-giyu", "character-anime-mitsuri", "character-anime-tengen", "character-anime-muichiro", "character-anime-nezuko"];
  const signature = (id: string) => JSON.stringify(heroFor(id)!.dance().map(track => [track.name, Array.from(track.times), Array.from(track.values)]));
  assert.equal(new Set(ids.map(signature)).size, ids.length);
  for (const id of ids) {
    const hero = heroFor(id)!;
    assert.notEqual(signature(id), signature("character-hero-ren"), `${id} must not reuse Ichigo's slash`);
    assert.ok(hero.fx.fx1!.boxes.length >= 4, `${id} has a visible move`);
    const { animations } = buildVoxelCharacter(id);
    const clip = animations.find(item => item.name === "Dance")!;
    assert.ok(clip.tracks.some(track => track.name === "body.position"));
    assert.ok(clip.tracks.some(track => track.name === "fx1.scale" && Math.max(...track.values) >= 1));
  }
  const inosuke = heroFor("character-anime-inosuke")!;
  assert.ok(inosuke.extras.some(box => box[7] === "armL" && box[5] > 0.6), "Inosuke carries a left sword");
  assert.ok(inosuke.extras.some(box => box[7] === "armR" && box[5] > 0.6), "Inosuke carries a right sword");
  assert.ok(heroFor("character-anime-rengoku")!.extras.some(box => box[6] === "#df583b"), "Rengoku has flame-coloured details");
});

test("slayer clips animate the rig and hide their effects again when idle", () => {
  for (const id of ["character-anime-zenitsu", "character-anime-inosuke", "character-anime-rengoku", "character-anime-shinobu", "character-anime-giyu", "character-anime-mitsuri", "character-anime-tengen", "character-anime-muichiro", "character-anime-nezuko"]) {
    const { scene, animations } = buildVoxelCharacter(id);
    const mixer = new THREE.AnimationMixer(scene);
    const dance = animations.find(clip => clip.name === "Dance")!;
    const fx = scene.getObjectByName("fx1")!;
    const arm = scene.getObjectByName("armR")!;
    mixer.clipAction(dance).play();
    mixer.setTime(1.5);
    assert.ok(fx.scale.x > 0.5, `${id} shows its effect during its move`);
    assert.ok(Math.abs(arm.quaternion.x) + Math.abs(arm.quaternion.y) > 0.1, `${id} moves its arm`);
    mixer.stopAllAction();
    mixer.clipAction(animations.find(clip => clip.name === "Idle")!).play();
    mixer.update(0.01);
    assert.ok(fx.scale.x < 0.001, `${id} hides its effect when idle`);
    mixer.stopAllAction();
  }
});

test("Straw Hat crew members have distinct clips, effects and equipment", async () => {
  const { heroFor } = await import("./heroAvatars");
  const ids = ["character-anime-nami", "character-anime-sanji", "character-anime-robin", "character-anime-usopp", "character-anime-chopper", "character-anime-franky", "character-anime-brook", "character-anime-jinbe"];
  const clipKey = (id: string) => JSON.stringify(heroFor(id)!.dance().map(track => [track.name, Array.from(track.times), Array.from(track.values)]));
  assert.equal(new Set(ids.map(clipKey)).size, ids.length);
  for (const id of ids) {
    const hero = heroFor(id)!;
    for (const previous of ["character-hero-gou", "character-hero-ren", "character-hero-rocco", "character-hero-sora"]) assert.notEqual(clipKey(id), clipKey(previous), id);
    assert.ok(hero.extras.length >= 3, `${id} has equipment or outfit details`);
    const { scene, animations } = buildVoxelCharacter(id);
    const mixer = new THREE.AnimationMixer(scene);
    const dance = animations.find(clip => clip.name === "Dance")!;
    const fx = scene.getObjectByName("fx1")!;
    mixer.clipAction(dance).play();
    mixer.setTime(1.75);
    assert.ok(fx.scale.x > 0.5, `${id} shows a signature effect`);
    mixer.stopAllAction();
    mixer.clipAction(animations.find(clip => clip.name === "Idle")!).play();
    mixer.update(0.01);
    assert.ok(fx.scale.x < 0.001, `${id} hides its effect in idle`);
    mixer.stopAllAction();
  }
  assert.ok(heroFor("character-anime-nami")!.extras.some(box => box[7] === "armR" && box[4] >= 0.7), "Nami carries her staff");
  assert.ok(heroFor("character-anime-usopp")!.extras.some(box => box[7] === "armR" && box[3] >= 0.2), "Usopp carries a slingshot");
  assert.ok(heroFor("character-anime-brook")!.extras.some(box => box[7] === "armR" && box[5] >= 0.7), "Brook carries Soul Solid");
  assert.ok(heroFor("character-anime-sanji")!.dance().some(track => track.name === "legR.quaternion"), "Sanji attacks with his leg");
  const monsterPoint = heroFor("character-anime-chopper")!.dance().find(track => track.name === "body.scale");
  assert.ok(monsterPoint && Math.max(...monsterPoint.values) > 1.3, "Chopper grows during Monster Point");
});

test("Naruto presets have individually animated jutsu and recognizable details", async () => {
  const { heroFor } = await import("./heroAvatars");
  const ids = ["character-anime-sasuke", "character-anime-sakura", "character-anime-kakashi", "character-anime-hinata", "character-anime-itachi", "character-anime-gaara", "character-anime-minato", "character-anime-jiraiya", "character-anime-rock-lee"];
  const signature = (id: string) => JSON.stringify(heroFor(id)!.dance().map(track => [track.name, Array.from(track.times), Array.from(track.values)]));
  assert.equal(new Set(ids.map(signature)).size, ids.length, "each ninja has distinct choreography");
  for (const id of ids) {
    const hero = heroFor(id)!;
    assert.notEqual(signature(id), signature("character-hero-kaze"), `${id} must not reuse Naruto's move`);
    assert.ok(hero.extras.length >= 4, `${id} has character details`);
    assert.ok(hero.fx.fx1!.boxes.length >= 4, `${id} has move effects`);
    const { scene, animations } = buildVoxelCharacter(id);
    const mixer = new THREE.AnimationMixer(scene);
    const fx = scene.getObjectByName("fx1")!;
    mixer.clipAction(animations.find(clip => clip.name === "Dance")!).play();
    mixer.setTime(1.7);
    assert.ok(fx.scale.x > 0.5, `${id} shows its effect during the move`);
    mixer.stopAllAction();
    mixer.clipAction(animations.find(clip => clip.name === "Idle")!).play();
    mixer.update(0.01);
    assert.ok(fx.scale.x < 0.001, `${id} hides its effect while idle`);
  }
  assert.ok(heroFor("character-anime-kakashi")!.extras.some(box => box[6] === "#293a48" && box[1] > 1), "Kakashi wears a face mask");
  assert.ok(heroFor("character-anime-gaara")!.extras.some(box => box[2] < -0.2 && box[4] > 0.4), "Gaara carries a gourd");
  assert.ok(heroFor("character-anime-minato")!.dance().some(track => track.name === "body.scale" && Math.min(...track.values) < 0.001), "Minato disappears during Flying Thunder God");
  assert.ok(heroFor("character-anime-rock-lee")!.dance().some(track => track.name === "legR.quaternion"), "Rock Lee kicks");
});

test("Minato's teleport is visible to the six-frame 2D sampler and resets after the move", () => {
  const { scene, animations } = buildVoxelCharacter("character-anime-minato");
  const mixer = new THREE.AnimationMixer(scene);
  const body = scene.getObjectByName("body")!;
  mixer.clipAction(animations.find(clip => clip.name === "Dance")!).play();
  mixer.setTime(1.5);
  assert.ok(body.scale.x < 0.001, "the 1.5s snapshot captures disappearance");
  mixer.setTime(2);
  assert.ok(body.scale.x > 0.99, "the next snapshot captures reappearance");
  mixer.stopAllAction();
  mixer.clipAction(animations.find(clip => clip.name === "Idle")!).play();
  mixer.update(0.01);
  assert.ok(body.scale.x > 0.99, "idle restores the character");
});

test("sorcerers have individual techniques, effects and equipment", async () => {
  const { heroFor } = await import("./heroAvatars");
  const ids = ["character-anime-yuji", "character-anime-sukuna", "character-anime-megumi", "character-anime-nobara", "character-anime-yuta", "character-anime-maki", "character-anime-nanami", "character-anime-toji", "character-anime-mahito"];
  const signature = (id: string) => JSON.stringify(heroFor(id)!.dance().map(track => [track.name, Array.from(track.times), Array.from(track.values)]));
  assert.equal(new Set(ids.map(signature)).size, ids.length);
  for (const id of ids) {
    const hero = heroFor(id)!;
    for (const base of ["character-hero-sora", "character-hero-ren", "character-hero-rocco", "character-hero-gou"]) assert.notEqual(signature(id), signature(base), id);
    assert.ok(hero.extras.length >= 3, `${id} has outfit or equipment details`);
    assert.ok(hero.fx.fx1!.boxes.length >= 4, `${id} has technique effects`);
    const { scene, animations } = buildVoxelCharacter(id);
    const mixer = new THREE.AnimationMixer(scene);
    const fx = scene.getObjectByName("fx1")!;
    mixer.clipAction(animations.find(clip => clip.name === "Dance")!).play();
    mixer.setTime(1.7);
    assert.ok(fx.scale.x > 0.5, `${id} shows its effect during the move`);
    mixer.stopAllAction();
    mixer.clipAction(animations.find(clip => clip.name === "Idle")!).play();
    mixer.update(0.01);
    assert.ok(fx.scale.x < 0.001, `${id} hides its effect while idle`);
  }
  assert.ok(heroFor("character-anime-nobara")!.extras.some(part => part[7] === "armR" && part[3] >= 0.2), "Nobara carries her hammer");
  assert.ok(heroFor("character-anime-megumi")!.fx.fx1!.boxes.some(part => part[6] === "#e7e7df"), "Megumi summons the white Divine Dog");
  assert.ok(heroFor("character-anime-megumi")!.fx.fx1!.boxes.some(part => part[6] === "#333640"), "Megumi summons the black Divine Dog");
});

test("Gojo combines red and blue into a purple effect, hidden outside the move", () => {
  const { scene, animations } = buildVoxelCharacter("character-hero-sora");
  const mixer = new THREE.AnimationMixer(scene);
  const purple = scene.getObjectByName("fx3")!;
  assert.ok(purple && purple.scale.x < 0.001);
  mixer.clipAction(animations.find(clip => clip.name === "Dance")!).play();
  mixer.setTime(2.35);
  assert.ok(purple.scale.x > 1, "purple appears during Hollow Purple");
  mixer.setTime(2.5);
  assert.ok(purple.scale.x > 0.5, "the 2D sampler captures the purple effect");
  mixer.stopAllAction();
  mixer.clipAction(animations.find(clip => clip.name === "Idle")!).play();
  mixer.update(0.01);
  assert.ok(purple.scale.x < 0.001, "purple is hidden after returning to idle");
});

test("Bleach characters use individual techniques and distinctive equipment", async () => {
  const { heroFor } = await import("./heroAvatars");
  const ids = ["character-anime-rukia", "character-anime-byakuya", "character-anime-renji", "character-anime-toshiro", "character-anime-kenpachi", "character-anime-uryu", "character-anime-orihime", "character-anime-aizen", "character-anime-yoruichi"];
  const signature = (id: string) => JSON.stringify(heroFor(id)!.dance().map(track => [track.name, Array.from(track.times), Array.from(track.values)]));
  assert.equal(new Set(ids.map(signature)).size, ids.length);
  for (const id of ids) {
    const hero = heroFor(id)!;
    for (const base of ["character-hero-ren", "character-hero-sora", "character-hero-gou"]) assert.notEqual(signature(id), signature(base), id);
    assert.ok(hero.extras.length >= 3, `${id} has clothing or equipment details`);
    assert.ok(hero.fx.fx1!.boxes.length >= 4, `${id} has technique effects`);
    const { scene, animations } = buildVoxelCharacter(id);
    const mixer = new THREE.AnimationMixer(scene);
    const fx = scene.getObjectByName("fx1")!;
    mixer.clipAction(animations.find(clip => clip.name === "Dance")!).play();
    mixer.setTime(1.5);
    assert.ok(fx.scale.x > 0.5, `${id} effect appears in a 2D snapshot`);
    mixer.stopAllAction();
    mixer.clipAction(animations.find(clip => clip.name === "Idle")!).play();
    mixer.update(0.01);
    assert.ok(fx.scale.x < 0.001, `${id} hides effects when idle`);
  }
  assert.ok(heroFor("character-anime-byakuya")!.fx.fx1!.boxes.some(box => box[6] === "#f1a8c3"), "Byakuya has cherry blossom petals");
  assert.ok(heroFor("character-anime-uryu")!.extras.some(box => box[7] === "armL" && box[4] > 0.3), "Uryu has a bow");
  assert.ok(heroFor("character-anime-kenpachi")!.extras.some(box => box[6] === "#29272a" && box[1] > 1.2), "Kenpachi has an eye patch");
  assert.ok(heroFor("character-anime-renji")!.fx.fx1!.boxes.length >= 5, "Renji extends segmented Zabimaru");
});

test("Ichigo carries a broad dark Zangetsu in his sword hand", async () => {
  const { heroFor } = await import("./heroAvatars");
  const blades = heroFor("character-hero-ren")!.extras.filter(part => part[7] === "armR" && part[5] > 0.7);
  assert.ok(blades.some(part => part[6] === "#353a42" && part[3] >= 0.09));
  assert.ok(blades.some(part => part[6] === "#dfe6ee"), "the blade has a contrasting cutting edge");
});

test("One Punch Man presets have individual moves and character details", async () => {
  const { heroFor } = await import("./heroAvatars");
  const ids = ["character-anime-genos", "character-anime-tatsumaki", "character-anime-fubuki", "character-anime-king", "character-anime-garou", "character-anime-mumen-rider", "character-anime-speed-o-sound-sonic", "character-anime-bang", "character-anime-atomic-samurai"];
  const signature = (id: string) => JSON.stringify(heroFor(id)!.dance().map(track => [track.name, Array.from(track.times), Array.from(track.values)]));
  assert.equal(new Set(ids.map(signature)).size, ids.length);
  for (const id of ids) {
    const hero = heroFor(id)!;
    for (const base of ["character-hero-gou", "character-hero-ren", "character-hero-rocco", "character-hero-sora"]) assert.notEqual(signature(id), signature(base), id);
    assert.ok(hero.extras.length >= 4, `${id} has individual outfit or equipment details`);
    assert.ok(hero.fx.fx1!.boxes.length >= 4, `${id} has move effects`);
    const { scene, animations } = buildVoxelCharacter(id);
    const mixer = new THREE.AnimationMixer(scene);
    const effect = scene.getObjectByName("fx1")!;
    mixer.clipAction(animations.find(clip => clip.name === "Dance")!).play();
    mixer.setTime(1.5);
    assert.ok(effect.scale.x > 0.5, `${id} effect appears in a 2D frame`);
    mixer.stopAllAction();
    mixer.clipAction(animations.find(clip => clip.name === "Idle")!).play();
    mixer.update(0.01);
    assert.ok(effect.scale.x < 0.001, `${id} effect hides in idle`);
  }
  assert.ok(heroFor("character-anime-genos")!.extras.some(part => part[7] === "armR" && part[6] === "#aab4bd"), "Genos has a mechanical arm");
  assert.ok(heroFor("character-anime-king")!.extras.filter(part => part[6] === "#a55b55").length >= 3, "King has three scars");
  assert.ok(heroFor("character-anime-atomic-samurai")!.extras.some(part => part[7] === "armR" && part[5] > 0.6), "Atomic Samurai has a sword");
  assert.ok(heroFor("character-anime-mumen-rider")!.fx.fx1!.boxes.some(part => part[6] === "#5d6156"), "Mumen Rider's Justice Crash includes bicycle wheels");
});


test("wild and unusual pets have distinct silhouettes and retain their motion clips", () => {
  const ids = ["animal-dog", "animal-cat", "animal-fox", "animal-elephant", "animal-giraffe", "animal-lion", "animal-deer", "animal-bunny", "animal-tiger", "gobkit-pet-animal-shark", "gobkit-pet-animal-jellyfish"];
  const geometry = (id: string) => JSON.stringify(petBoxes(id).map(box => box.slice(0, 6)));
  assert.equal(new Set(ids.map(geometry)).size, ids.length);
  const height = (id: string) => Math.max(...petBoxes(id).map(box => box[1] + box[4] / 2));
  assert.ok(height("animal-giraffe") > height("animal-dog"));
  for (const id of ids) assert.ok(buildVoxelPet(id).animations.some(clip => clip.name === "Walk"), id);
});

test("Attack on Titan characters each have their own animated move", async () => {
  const { heroFor } = await import("./heroAvatars");
  const ids = KENNEY_CHARACTER_IDS.filter(id => id.startsWith("character-aot-"));
  assert.equal(ids.length, 10);
  const signatures = ids.map(id => JSON.stringify(heroFor(id)!.dance().map(track => [track.name, Array.from(track.times), Array.from(track.values)])));
  assert.equal(new Set(signatures).size, 10);
  for (const id of ids) {
    const { scene, animations } = buildVoxelCharacter(id);
    const mixer = new THREE.AnimationMixer(scene);
    mixer.clipAction(animations.find(clip => clip.name === "Dance")!).play();
    mixer.setTime(1.7);
    assert.ok(scene.getObjectByName("fx1")!.scale.x > 0.5, id);
    mixer.stopAllAction();
  }
});

test("Dragon Ball characters have individual moves and effects visible to 2D dance frames", async () => {
  const { heroFor, FX_HIDDEN_SCALE } = await import("./heroAvatars");
  const ids = ["goku", "vegeta", "gohan", "piccolo", "krillin", "trunks", "bulma", "frieza", "android-18", "cell"].map(name => `character-anime-${name}`);
  const signature = (id: string) => JSON.stringify(heroFor(id)!.dance().map(track => [track.name, Array.from(track.times), Array.from(track.values)]));
  assert.equal(new Set(ids.map(signature)).size, ids.length);
  for (const id of ids) {
    const { scene, animations } = buildVoxelCharacter(id);
    const mixer = new THREE.AnimationMixer(scene);
    const dance = animations.find(clip => clip.name === "Dance")!;
    mixer.clipAction(dance).play();
    assert.ok([1, 1.5, 2].some(time => { mixer.setTime(time); return scene.getObjectByName("fx1")!.scale.x > 0.5; }), `${id} effect appears in sampled 2D frames`);
    mixer.stopAllAction();
    mixer.clipAction(animations.find(clip => clip.name === "Idle")!).play();
    mixer.update(0.01);
    assert.ok(scene.getObjectByName("fx1")!.scale.x <= FX_HIDDEN_SCALE * 2, `${id} effect resets`);
  }
  assert.ok(heroFor("character-anime-krillin")!.dance().some(track => track.name === "fx1.quaternion"), "Destructo Disc spins");
  assert.ok(heroFor("character-anime-krillin")!.dance().some(track => track.name === "fx1.position"), "Destructo Disc travels");
  assert.ok(heroFor("character-anime-piccolo")!.fx.fx1!.boxes.length > 3, "Special Beam Cannon has a spiral");
  assert.ok(heroFor("character-anime-bulma")!.fx.fx1!.boxes.length >= 6, "capsule reveals a vehicle");
  for (const id of ["piccolo", "frieza", "cell"]) assert.notEqual(heroFor(`character-anime-${id}`)!.outfit.skin, "#f1c9a5", `${id} has distinctive skin`);
});
