import type { RoomLayout, RoomLayoutProp } from "@gammyverse/shared";
import { AmbientClock, type AmbientFrame } from "../environment/ambient";
import { AmbientSites } from "../environment/sites";
import { worldToScreen, type Map2dProjection } from "./map2dProjection";

const TAU_RAD = Math.PI * 2;
const MAX_SITE_COUNT = 140;
const MIN_DETAIL_PX_PER_M = 5;
const PARTICLE_RADIUS_PX = 1.5;
/** Ambient frames never invalidate the cached floor and furniture pictures. */
export function environmentTick(timeS: number, hz: number, enabled: boolean): number {
  return enabled ? Math.floor(timeS * Math.max(1, hz)) : -1;
}

/** Keep westward drift on the canvas. Integrating the periodic component avoids
 * multiplying changes in wind speed by all the seconds since midnight. */
export function rainX(index:number, seconds:number, windX:number, widthPx:number) {
  const span = widthPx + 20;
  const x = index*137.5 + seconds*12 + 40*Math.sin(seconds*0.38) + windX*20;
  return ((x%span)+span)%span;
}

export class Map2dEnvironment {
  private readonly clock = new AmbientClock();
  private readonly sites = new AmbientSites();
  private frame: AmbientFrame | undefined;
  private props?: RoomLayoutProp[];
  private mills:RoomLayoutProp[]=[];
  private tick = -2;
  private wasEnabled = false;

  update(nowMs: number, enabled: boolean): boolean {
    const frame = this.clock.sample(nowMs, enabled);
    this.frame = frame;
    const tick = environmentTick(frame.time, frame.hz, frame.enabled);
    const changed = tick !== this.tick || frame.enabled !== this.wasEnabled;
    this.tick = tick;
    this.wasEnabled = frame.enabled;
    return changed;
  }

  draw(ctx: CanvasRenderingContext2D, p: Map2dProjection, layout: RoomLayout | null, hidden: (site:{x:number;z:number})=>boolean = ()=>false): void {
    const f = this.frame;
    if (!f || !layout) return;
    if(this.props!==layout.props) {
      this.props=layout.props;
      this.mills=layout.props.filter(prop=>prop.asset.startsWith("gv-windmill-") && Math.round(prop.rotation/(Math.PI/2))%4===0);
    }
    if(!f.enabled && !this.mills.length) return;
    const radius = Math.hypot(p.widthPx, p.heightPx) / (2 * p.pxPerM) + 3;
    const scale = p.pxPerM;
    const count = Math.min(MAX_SITE_COUNT, f.budget);
    const sites = f.enabled ? this.sites.visible(layout, p.center.x, p.center.z, radius, count) : [];
    ctx.save();
    ctx.lineWidth = Math.max(1, p.pxPerM * 0.035);
    const t = f.enabled ? Math.floor(f.time * f.hz) / Math.max(1, f.hz) : 0;
    for (const mill of this.mills) {
      if(hidden(mill)) continue;
      const at=worldToScreen(p,mill,mill.elevation??0);
      if(at.x < -2*scale || at.x>p.widthPx+2*scale || at.y < -scale || at.y>p.heightPx+4*scale) continue;
      ctx.save();ctx.translate(at.x,at.y);
      ctx.translate(0, (18.5-66*.75)*scale/32);
      ctx.scale(1,.75);
      ctx.rotate(-t*1.3-Math.sin(t*.63)*.5+Math.PI/4);
      for(let j=0;j<4;j++) {
        ctx.rotate(TAU_RAD/4);
        ctx.fillStyle="#63422c";ctx.fillRect(0,-.07*scale,1.6*scale,.14*scale);
        ctx.fillRect(.4*scale,0,1.2*scale,.39*scale);
        for(let n=0;n<4;n++) {
          ctx.fillStyle=n%2?"#fff1ca":mill.asset.endsWith("red")?"#b64e41":"#447861";
          ctx.fillRect((.46+n*.27)*scale,.07*scale,.27*scale,.26*scale);
        }
      }
      ctx.fillStyle="#eebb63";ctx.fillRect(-.13*scale,-.13*scale,.26*scale,.26*scale);
      ctx.restore();
    }
    if(!f.enabled) {ctx.restore();return;}
    for (const site of sites) {
      if (hidden(site)) continue;
      const at = worldToScreen(p, site, site.y), phase = site.seed * TAU_RAD;
      const size = Math.min(2, Math.max(0.2, site.width));
      if (at.x < -120 || at.y < -160 || at.x > p.widthPx+120 || at.y > p.heightPx+160) continue;
      ctx.save();
      ctx.translate(at.x, at.y);
      const stroke = (colour: string, x1:number,y1:number,x2:number,y2:number) => {
        ctx.strokeStyle=colour;ctx.beginPath();ctx.moveTo(x1*scale,y1*scale);ctx.lineTo(x2*scale,y2*scale);ctx.stroke();
      };
      const spark = (colour:string,x:number,y:number,r=PARTICLE_RADIUS_PX) => {ctx.fillStyle=colour;ctx.fillRect(x*scale-r,y*scale-r,r*2,r*2);};
      switch(site.kind) {
        case "tree": case "grass": case "flower": {
          if(scale<MIN_DETAIL_PX_PER_M) break;
          const tree = site.kind === "tree", height = tree ? 1.5 : .2;
          const sway = Math.sin(t*1.4+phase)*.13+f.windX*.12;
          for(let k=0;k<4;k++) {
            const x=(k/3-.5)*size, y=-height-.13*Math.cos(k+phase);
            stroke(tree?"#86ae58":"#a4c76a",x,y,x+sway,y-.13);
          }
          if(f.level>=2) {
            const drift=(t*.17+site.seed)%1;
            spark(site.kind==="flower"?"#edb5d8":"#bdc978",(drift-.5)*size,-height+drift*.8,1);
            if(site.kind==="flower") {
              const wing=Math.abs(Math.sin(t*11+phase))*.07;
              spark("#f4d687",Math.sin(t+phase)*.5-wing,-.5+Math.cos(t*1.7+phase)*.13,1.4);
              spark("#ecb9e2",Math.sin(t+phase)*.5+wing,-.5+Math.cos(t*1.7+phase)*.13,1.4);
            }
            if(tree && site.seed < 0.15 && f.night < 0.4) {
              const bx=Math.sin(t*.4+phase)*2, by=-2.3+Math.cos(t*.8+phase)*.25;
              const wing=Math.sin(t*12+phase)*.09;
              stroke("#414861",bx-.14,by+wing,bx,by);
              stroke("#414861",bx,by,bx+.14,by+wing);
            }
            if(f.night>.3) spark("#d9f28c",Math.sin(t*.7+phase)*.6,-.3+Math.cos(t*.9+phase)*.2,1+Math.sin(t*2+phase)*.5);
          }
          break;
        }
        case "water": case "fountain": {
          ctx.strokeStyle="#a4e2ed";ctx.globalAlpha=.4;
          for(let k=0;k<3;k++) {
            const r=((t*.35+site.seed+k/3)%1)*size*.5;
            ctx.beginPath();ctx.ellipse(0,-.04*scale,Math.max(1,r*scale),Math.max(1,r*scale*.3),0,0,TAU_RAD);ctx.stroke();
          }
          if(site.kind==="fountain") for(let k=0;k<5;k++) {
            const u=(t*.6+k/5)%1;
            spark("#d7f5ff",Math.sin(phase+k)*u*.35,-Math.sin(u*Math.PI)*.9,1.1);
          }
          if(f.level>=2 && site.kind==="water") spark("#f9bc72",Math.sin(t*.3+phase)*size*.3,Math.cos(t*.4+phase)*.16,1.5);
          break;
        }
        case "mill": case "fan": {
          if(site.asset.startsWith("gv-windmill-")) break;
          const r=site.kind==="mill"?.5:.2;
          ctx.translate(0,-(site.kind==="mill"?1.5:.5)*scale);
          for(let k=0;k<4;k++) {const a=t*(site.kind==="mill"?1.3:6)+phase+Math.sin(t*.63)*.5+k*TAU_RAD/4;stroke("#e2d7b9",0,0,Math.cos(a)*r,Math.sin(a)*r);}
          break;
        }
        case "coffee": case "food": case "ac": {
          ctx.globalAlpha=.25;
          for(let k=0;k<3;k++) {const u=(t*.35+k/3)%1;spark("#eef3f7",Math.sin(t*2+k)*.05+f.windX*u*.06,-.65-u*.45,(1-u)*2.2);}
          break;
        }
        case "fire":
          for(let k=0;k<5;k++) {const u=(t*.8+k/5)%1;spark(k%2?"#ffcb6b":"#ff8136",Math.sin(t*5+k)*.13,-.1-u*.6,(1-u)*3);}
          break;
        case "screen":
          ctx.globalAlpha=.25;stroke("#95e6ef",-.12,-.6,.12,-.6);spark("#a1f5ee",((t*.08+site.seed)%.22)-.11,-.5,1);break;
        case "light": case "traffic": {
          const colour=site.kind==="traffic"?["#ff705f","#ffdb71","#7de2a0"][Math.floor(t/5+site.seed*3)%3]! : "#ffe7ad";
          ctx.globalAlpha=site.kind==="traffic"?.9:.15+f.night*.45;
          spark(colour,0,-1.2,2.2);break;
        }
        case "flag": stroke("#d2b7dd",0,-1.2,.35,-1.2+Math.sin(t*3+phase)*.12);break;
        case "road":
          if(f.level>=2) {
            const u=(t*.12+site.seed)%1;
            if(site.depth>site.width) ctx.rotate(Math.PI/2);
            ctx.translate((u-.5)*Math.min(8, Math.max(site.width,site.depth))*scale,0);
            ctx.globalAlpha=Math.min(1, u*9, (1-u)*9);
            ctx.fillStyle=site.seed>.5?"#718ca8":"#eaa44c";
            ctx.fillRect(-.46*scale,-.21*scale,.92*scale,.42*scale);
            ctx.fillStyle="#374960";
            ctx.fillRect(-.24*scale,-.17*scale,.44*scale,.34*scale);
            spark("#ffefb5",.38,-.14);spark("#ffefb5",.38,.14);
          }
          break;
      }
      ctx.restore();
    }
    // Full-screen colour washes are cheap fills. Names are painted afterwards by the caller.
    ctx.fillStyle=`rgba(22,32,74,${f.night*.19})`;ctx.fillRect(0,0,p.widthPx,p.heightPx);
    ctx.fillStyle=`rgba(238,157,106,${f.dusk*.065})`;ctx.fillRect(0,0,p.widthPx,p.heightPx);
    {
      ctx.fillStyle=`rgba(235,241,246,${f.fog*.12})`;ctx.fillRect(0,0,p.widthPx,p.heightPx);
      // Clouds move across the visible scene, fixed in world coordinates through the camera centre.
      ctx.fillStyle="rgba(31,45,57,0.035)";
      for(let k=0;k<(f.level>=2?3:0);k++){const x=(((k*373+t*8-p.center.x*scale*.1)%(p.widthPx+240)+p.widthPx+240)%(p.widthPx+240))-120;ctx.beginPath();ctx.ellipse(x,p.heightPx*(k+.5)/3,150,45,.15,0,TAU_RAD);ctx.fill();}
      if(f.rain>.05) {
        ctx.save();ctx.beginPath();ctx.rect(0,0,p.widthPx,p.heightPx);
        // Saved room zones supply precipitation shelter without changing persistence.
        for(const floor of layout.zones) {
          if(floor.kind === "place") continue;
          const q=worldToScreen(p,floor), w=floor.width*scale, d=floor.depth*scale;
          if(q.x+w/2<0 || q.x-w/2>p.widthPx || q.y+d/2<0 || q.y-d/2>p.heightPx) continue;
          ctx.rect(q.x-w/2,q.y-d/2,w,d);
        }
        ctx.clip("evenodd");ctx.strokeStyle=`rgba(196,224,243,${f.rain*.4})`;
        for(let k=0;k<Math.min(70,count);k++) {const x=rainX(k,t,f.windX,p.widthPx), y=(k*83+t*260)%(p.heightPx+20);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+f.windX*3,y+6);ctx.stroke();}
        ctx.restore();
      }
    }
    ctx.restore();
  }
}
