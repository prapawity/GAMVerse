import * as THREE from "three";
import type { RoomLayout } from "@gammyverse/shared";
import { setArtClock, setArtWind } from "../../assets/voxelArt/artMaterial";
import { AmbientClock, type AmbientFrame } from "./ambient";
import { AmbientSites } from "./sites";
import { LivingScene } from "./LivingScene";

const RADIUS_M = [12,20,30,38] as const;
const MAX_SITES = 160, NIGHT = new THREE.Color(0x829ee8), SUNSET = new THREE.Color(0xffb077);
const FOG = new THREE.Color(0xbfcbd5);

export class WorldEnvironment {
  private readonly clock = new AmbientClock();
  private readonly sites = new AmbientSites();
  private readonly group = new THREE.Group();
  private readonly living = new LivingScene(this.group);
  private readonly lights: {light:THREE.Light; colour:THREE.Color; intensity:number}[] = [];
  private readonly sky?:THREE.Color;
  private readonly haze?:THREE.Color;
  private last?:AmbientFrame;

  constructor(private scene:THREE.Scene,campus:THREE.Group,painted:THREE.Group|undefined,
    private ground:(x:number,z:number)=>number, private offset:{x:number;z:number}) {
    for (const root of [scene,campus,painted]) {
      for (const light of root?.children??[]) if (light instanceof THREE.Light) {
        this.lights.push({light,colour:light.color.clone(),intensity:light.intensity});
      }
    }
    if (scene.background instanceof THREE.Color) this.sky=scene.background.clone();
    this.haze=scene.fog?.color.clone();
    scene.add(this.group);
  }
  update(now:number,layout:RoomLayout|null,focus:THREE.Vector3,overview:boolean,enabled:boolean,saver:boolean,hidden:(site:{x:number;z:number})=>boolean = ()=>false) {
    const f=this.clock.sample(now,enabled && !!layout,saver);
    if (f.enabled) setArtClock((Date.now()/1000)%86400);
    // followHaze resets near and far before each render, including between ambient ticks.
    if(this.scene.fog instanceof THREE.Fog && f.enabled) this.scene.fog.near *= 1-f.fog*0.85;
    if (this.last===f) return;
    this.last=f;
    const night=f.enabled?f.night:0,dusk=f.enabled?f.dusk:0,fog=f.enabled?f.fog:0;
    setArtWind(f.enabled && f.level ? f.windX : 0,f.enabled && f.level ? f.windZ : 0);
    for (const {light,colour,intensity} of this.lights) {
      light.color.copy(colour).lerp(SUNSET,dusk*0.55).lerp(NIGHT,night*0.52);
      light.intensity=intensity*(1-night*0.36-dusk*0.1-fog*0.1);
    }
    if(this.sky && this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(this.sky).lerp(SUNSET,dusk*0.6).lerp(NIGHT,night).lerp(FOG,fog*0.8);
    }
    if(this.haze && this.scene.fog) {
      this.scene.fog.color.copy(this.haze).lerp(NIGHT,night).lerp(FOG,fog);
    }
    this.group.position.set(overview?this.offset.x:0,0,overview?this.offset.z:0);
    const x=focus.x-this.group.position.x,z=focus.z-this.group.position.z;
    const nearby=f.enabled?this.sites.visible(layout,x,z,RADIUS_M[f.level],MAX_SITES):[];
    const rooms=layout?.zones.filter(room=>room.kind!=="place" && Math.abs(room.x-x)<room.width/2+22 && Math.abs(room.z-z)<room.depth/2+22);
    this.living.update(f,nearby.filter(site=>!hidden(site)),x,z,this.ground,(px,pz)=>rooms?.some(room=>Math.abs(room.x-px)<=room.width/2 && Math.abs(room.z-pz)<=room.depth/2)??false);
  }
  dispose() {
    this.living.dispose();
    this.group.removeFromParent();
    setArtWind(0,0);
  }
}
