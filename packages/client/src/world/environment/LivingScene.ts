import * as THREE from 'three';
import type { AmbientFrame } from './ambient';
import type { Site } from './sites';

export const ENVIRONMENT_MAX_INSTANCES = 2048;
const AMBIENT_RADIUS_M = 38, MAX_SITES = 160, TAU_RAD = Math.PI * 2;
const SKY_HEIGHT_M = 13, RAIN_HEIGHT_M = 8;

/** One draw call for bounded decorative motion. No colliders, lights, shadows or transparent sorting. */
export class LivingScene {
  private readonly geometry = new THREE.BoxGeometry(1,1,1);
  private readonly material = new THREE.MeshBasicMaterial({color:0xffffff});
  private readonly mesh = new THREE.InstancedMesh(this.geometry,this.material,ENVIRONMENT_MAX_INSTANCES);
  private readonly transform = new THREE.Object3D();
  private readonly colour = new THREE.Color();
  private used = 0;
  private limit = 0;
  private disposed = false;
  get count() { return this.used; }
  constructor(private readonly scene:THREE.Object3D) {
    this.mesh.name='living-environment';
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled=false; // Instances are already selected around the current view centre.
    this.mesh.castShadow=false;this.mesh.receiveShadow=false;
    this.mesh.count=0;this.mesh.visible=false;
    this.scene.add(this.mesh);
  }
  private box(x:number,y:number,z:number,w:number,h:number,d:number,colour:number,rx=0,ry=0,rz=0) {
    if(this.used>=this.limit)return;
    const t=this.transform;
    t.position.set(x,y,z);t.scale.set(w,h,d);t.rotation.set(rx,ry,rz);t.updateMatrix();
    this.mesh.setMatrixAt(this.used,t.matrix);this.colour.setHex(colour);this.mesh.setColorAt(this.used,this.colour);this.used++;
  }
  update(frame:AmbientFrame,sites:readonly Site[],x:number,z:number,groundY:(x:number,z:number)=>number, covered:(x:number,z:number)=>boolean = ()=>false) {
    if(this.disposed)return;
    this.used=0;
    this.limit=Math.min(ENVIRONMENT_MAX_INSTANCES,Math.max(0,Math.floor(frame.budget)));
    this.mesh.visible=frame.enabled && this.limit>0;
    if(!this.mesh.visible){this.mesh.count=0;return;}
    const t=frame.time, wind=Math.hypot(frame.windX,frame.windZ);
    // Reserve a quarter for weather so dense gardens cannot starve atmospheric effects.
    const fullLimit=this.limit;this.limit=Math.floor(fullLimit*.76);
    const cloudShadow=0x9baf9a;
    for(let i=0;i<Math.min(MAX_SITES,sites.length) && this.used<this.limit;i++) {
      const site=sites[i]!, dx=site.x-x,dz=site.z-z;
      if(dx*dx+dz*dz>AMBIENT_RADIUS_M*AMBIENT_RADIUS_M)continue;
      const sx=site.x,sz=site.z,base=groundY(sx,sz)+site.y,p=site.seed*TAU_RAD;
      const sway=Math.sin(t*1.6+p+sx*.14+sz*.09)*(.08+wind*.12);
      const close=dx*dx+dz*dz<225;
      const width=Math.max(.3,site.width), depth=Math.max(.3,site.depth);
      const local=(lx:number,ly:number,lz:number,w:number,h:number,d:number,c:number,rx=0,ry=0,rz=0)=>{
        const co=Math.cos(site.rotation),si=Math.sin(site.rotation);
        this.box(sx+co*lx+si*lz,base+ly,sz-si*lx+co*lz,w,h,d,c,rx,ry+site.rotation,rz);
      };
      switch(site.kind) {
        case 'tree': {
          // The vertex shader moves the existing canopy. Only falling leaves need instances.
          if(frame.level>=2 && close && !site.asset.includes("bush")) {
            const life=(t*.17+site.seed)%1;
            local(Math.sin(p+t*.7)*width*.6+frame.windX*life,3-life*2.8,Math.cos(p+t*.5)*width*.5+frame.windZ*life,.09,.025,.15,0xbca45c,life*3,p+t,life);
            if (site.seed>0.15 || frame.night>0.4) break;
            const a=t*.4+p;
            local(Math.sin(a)*2,2.8+Math.sin(a*2)*.2,Math.cos(a)*1.7,.15,.055,.05,0x5d5c71,0,a,Math.sin(t*14+p)*.65);
          }
          break;
        }
        case 'grass': case 'flower': {
          for(let j=0;j<(close?4:2);j++) {
            const a=p+j*2.3,lx=Math.sin(a)*width*.35,lz=Math.cos(a)*depth*.35;
            local(lx+sway*.14,.16,lz,.045,.28,.07,0x72a746,sway,0,sway);
            if(site.kind==='flower')local(lx+sway*.25,.31,lz,.11,.065,.11,j%2?0xffd387:0xe6a0b9,sway,0,sway);
          }
          if(site.kind==='flower' && frame.level>=2 && close) {
            const flap=Math.abs(Math.sin(t*9+p)),a=t*.65+p;
            local(Math.cos(a)*.6,.65+Math.sin(a*3)*.2,Math.sin(a)*.5,.16,.025+.1*flap,.055,0xeec76e,0,a,flap);
          }
          break;
        }
        case 'water': case 'fountain': {
          for(let j=0;j<3;j++) {
            const a=p+j*2.09,rr=(t*.35+j*.33)%1;
            local(Math.sin(a)*width*.26,.06,Math.cos(a)*depth*.26,.2+rr*.4,.025,.045,0xb5e9e6,0,t*.08);
          }
          if(site.kind==='fountain')for(let j=0;j<6;j++) {
            const a=j*TAU_RAD/6,q=(t*.8+site.seed+j*.17)%1;
            local(Math.cos(a)*q*.65,.25+Math.sin(q*Math.PI)*1.05,Math.sin(a)*q*.65,.055,.12,.055,0xc3f3ff,q*.7,a);
          }
          if(frame.level>=2 && close) {
            const a=t*.25+p;
            local(Math.cos(a)*width*.25,.035,Math.sin(a)*depth*.25,.17,.03,.055,0xe8b65b,0,-a);
          }
          break;
        }
        case 'coffee': case 'food': case 'ac': {
          const h=site.kind==='ac'?1.6:/drink|mug/.test(site.asset)?.16:.85;
          for(let j=0;j<3;j++) {
            const life=(t*.42+j*.33+site.seed)%1, s=.035+life*.07;
            local(Math.sin(t+life*3+p)*.035+frame.windX*life*.06,h+life*.5,frame.windZ*life*.06,s,s*.65,s,life>.65?0xd4dcdf:0xf0e6d8);
          }
          break;
        }
        case 'fire': {
          for(let j=0;j<4;j++) {
            const q=(t*.8+site.seed+j*.25)%1;
            local(Math.sin(p+j)*.18+sway*q,.16+q*.7,Math.cos(p+j)*.13,.14*(1-q)+.025,.2*(1-q)+.025,.13*(1-q)+.02,j%2?0xffa839:0xffd667,0,p,q*.3);
          }
          break;
        }
        case 'mill': case 'fan': {
          if(site.asset.startsWith('gv-windmill-')) break;
          const h=site.kind==='mill'?1.8:.85, r=site.kind==='mill'?.75:.23;
          const spin=t*(site.kind==='mill'?1.3:6)+p+Math.sin(t*.63)*.5;
          for(let j=0;j<4;j++) {
            const a=spin+j*Math.PI/2;
            local(Math.cos(a)*r*.5,h+Math.sin(a)*r*.5,.23,r,.07,.055,site.kind==='mill'?0xd8b98a:0xa6c6cc,0,0,a);
          }
          break;
        }
        case 'flag': {
          for(let j=0;j<4;j++)local(.08+j*.11,1.8+Math.sin(t*3+p+j*.8)*.05,.05+Math.sin(t*3+p+j*.8)*.09,.12,.28,.025,j%2?0xdca055:0xe3b772,0,0,sway);
          break;
        }
        case 'screen': {
          const offset=(t*.09+site.seed)%1;
          for(let j=0;j<3;j++)local(-.1+j*.08,.94+offset*.07,.17,.055,.025,.015,j%2?0x88d3dc:0xa8d9a4);
          break;
        }
        case 'light': case 'traffic': {
          const traffic=site.kind==='traffic',phase=Math.floor((t+site.seed*9)/5)%3;
          const colour=traffic?[0xeb6658,0xe8c95d,0x70cf8d][phase]!:0xffdf9e;
          local(0,traffic?1.55:1.9,.11,.08,traffic?.09:.05,.065,colour);
          if(!traffic&&frame.night>.2)local(0,.025,0,.36,.014,.36,0xbcb58a,0,p);
          break;
        }
        case 'road': {
          if(frame.level<2||!close)break;
          const span=Math.min(8,Math.max(width,depth)),q=(t*.12+site.seed)%1;
          // Traffic stays inside the decorative road footprint and has no server collision state.
          const ax=width>=depth?1:0,az=1-ax;
          const cx=(q-.5)*span*ax,cz=(q-.5)*span*az,turn=ax?Math.PI/2:0;
          local(cx,.14,cz,.42,.18,.92,site.seed>.5?0x718ca8:0xeaa44c,0,turn);
          local(cx,.29,cz,.36,.14,.48,0x374960,0,turn);
          for(const side of [-1,1]) local(cx+ax*.45+az*.14*side,.18,cz+az*.45+ax*.14*side,.08,.06,.08,0xffefb5);
          break;
        }
      }
      if(frame.night>.6&&frame.level>=2&&(site.kind==='tree'||site.kind==='flower')&&close){
        const a=p+t*.5;
        local(Math.sin(a)*.8,.35+Math.sin(t*.8+p)*.3,Math.cos(a)*.8,.025,.025,.025,Math.sin(t*3+p)>.2?0xe5f2a1:0x8ea168);
      }
    }
    this.limit=fullLimit;
    if(frame.level>=2) {
      // Clouds and shadows share paths. Two flat silhouettes avoid costly volumetric rendering.
      for(let i=0;i<3;i++) {
        const phase=(t*.035+i*.331)%1,cx=x+(phase-.5)*44,cz=z+Math.sin(i*3.7)*14;
        for(let j=0;j<3;j++)this.box(cx+j*1.4,SKY_HEIGHT_M+i*.25,cz,3,.22,1.8,frame.night>.5?0x7d899b:0xe8eff0,0,.12);
        if(frame.level===3 && !covered(cx,cz)) this.box(cx,groundY(cx,cz)+.02,cz,3,.008,1.1,cloudShadow,0,.12);
      }
    }
    if(frame.rain>.05) {
      const drops=Math.min(90,Math.floor(90*frame.rain*(frame.level+1)/4));
      for(let i=0;i<drops;i++) {
        const px=x+Math.sin(i*137.5)*15,pz=z+Math.cos(i*71.7)*15,q=(t*1.5+i*.618)%1;
        if(covered(px,pz))continue;
        this.box(px+frame.windX*q*.6,groundY(px,pz)+RAIN_HEIGHT_M*(1-q),pz+frame.windZ*q*.6,.018,.2,.018,0xb8d4e3,.1,0,-frame.windX*.1);
        if(frame.level>=2&&q>.9)this.box(px,groundY(px,pz)+.035,pz,.09,.016,.09,0xb8d4e3);
      }
    }
    this.mesh.count=this.used;
    this.mesh.instanceMatrix.needsUpdate=true;
    if(this.mesh.instanceColor)this.mesh.instanceColor.needsUpdate=true;
  }
  dispose() {
    if(this.disposed)return;
    this.disposed=true;this.scene.remove(this.mesh);this.mesh.dispose();this.geometry.dispose();this.material.dispose();this.used=0;
  }
}
