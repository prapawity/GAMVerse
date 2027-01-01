import type { Form, Layer } from "./signatures/sequence";
import { propShape } from "./signatures/propShapes";

// Effect-local centres and sizes in metres. Both views use these same coloured voxels.
export type Block = readonly [number,number,number,number,number,number,string];
const shapes = new WeakMap<Layer, Block[]>();
const TAU = Math.PI * 2;
export function suppliedMoveGeometry(layer: Layer): Block[] {
  let blocks = shapes.get(layer);
  if (!blocks) {
    blocks = shape(layer[0], layer[1], layer[2]);
    shapes.set(layer, blocks);
  }
  return blocks;
}

function shape(form: Form, main: string, light: string) {
  const out: Block[] = [];
  const box = (x:number,y:number,z:number,w:number,h=w,d=w,c=main) => out.push([x,y,z,w,h,d,c]);
  const dot = (x:number,y:number,z:number,s:number,c=main) => box(x,y,z,s,s,s,c);
  const arc = (count:number, fn:(a:number,t:number,i:number)=>void) => {
    for (let i=0;i<count;i++) fn(i/count*TAU,i/count,i);
  };
  const {sin,cos,PI} = Math;
  switch (form) {
    case "sphere":
      // A hollow field keeps the caster and the descending sword visible.
      arc(36,(angle,_,i)=>{
        const x=.55*cos(angle), y=.55*sin(angle);
        dot(x,0,y,.06,light);
        if(i%2===0) {
          dot(x,y,0,.05);
          dot(0,y,x,.05);
        }
      });
      break;
    case "ball":
      for (let i=-3;i<=3;i++) {
        const w = Math.sqrt(1-i*i/12)*0.81;
        box(0,i*0.117,0,w,0.13,w*0.72);
        box(0,i*0.117,0,w*0.7,0.13,w);
      }
      arc(32,(a)=>dot(0.45*cos(a),0.14*sin(a),0.45*sin(a),0.086,light));
      box(-0.14,0.18,0.31,0.18,0.095,0.07,light);
      break;
    case "vortex":
      for (const [w,h] of [[0.46,0.25],[0.33,0.4],[0.26,0.48]] as const) box(0,0,0,w,h,w);
      for (const dir of [-1,1]) arc(48,(a,t)=>dot(t*0.49*cos(a*1.5)*dir,t*0.49*sin(a*1.5)*dir,0.16*cos(a),0.045+0.055*t,dir>0?main:light));
      break;
    case "ring": case "shield": case "web":
      arc(40,(a,_,i)=>{
        dot(cos(a)*0.47,sin(a)*0.47,form==="ring"?0.08*sin(a*2):0,0.079,i%5?main:light);
        if (form==="ring") return;
        dot(cos(a)*0.27,sin(a)*0.27,0.07,0.06,light);
        if (i%5===0) for (let k=1;k<10;k++) dot(cos(a)*k*0.05,sin(a)*k*0.05,0.12-k*0.012,0.052);
      });
      if (form==="shield") {
        box(0,0,0,0.76,0.62,0.08);
        box(0,0,0,0.58,0.8,0.08);
        dot(0,0,0.08,0.2,light);
      }
      break;
    case "beam": case "bolt": case "chain": case "arrows":
      if (form==="beam") {
        box(0,0,0.5,0.14,0.14,1,light);
        arc(6,a=>box(cos(a)*0.095,sin(a)*0.095,0.5,0.055,0.055,1));
      } else if (form==="arrows") {
        box(0,0,0.47,0.055,0.055,0.94);
        for(let i=0;i<4;i++) dot(0,0,0.84+i*0.045,0.18-i*0.04,light);
        box(0,0,0.1,0.15,0.04,0.2,light);
      } else if(form==="chain") {
        for(let i=0;i<7;i++) arc(12,a=>dot(i%2?0:0.056*cos(a),i%2?0.056*cos(a):0,i/7+0.07+0.083*sin(a),0.045,i%2?main:light));
      } else {
        for (let i=0;i<36;i++) {
          const t=i/36, x=sin(t*29)*0.085, y=sin(47*t)*0.062;
          dot(x,y,t,0.087);
          dot(x,y+0.03,t,0.055,light);
          if (i%12<7) dot(x+(i%12)*0.031,y,t,0.04,light);
        }
      }
      break;
    case "blade":
      box(0,0.47,0,0.084,0.94,0.055);
      box(-0.045,0.54,0,0.036,0.91,0.05,light);
      box(0,0.12,0,0.28,0.055,0.09,light);
      break;
    case "slash": case "wave": case "claws":
      for (let j=0;j<(form==="claws"?3:1);j++) arc(32,(_,t)=>{
        const a=(t-0.5)*2.9, x=sin(a)*0.53, y=(cos(a)-0.6)*0.46+j*0.15;
        const w=0.035+0.105*sin(PI*t);
        const z = form==="wave" ? 0.33*cos(a) : 0.11*sin(a*2);
        box(x,y,z,0.055,w,form==="wave"?0.14:0.065);
        dot(x,y+w*0.46,z+0.03,0.05,light);
        if(form==="wave") dot(x,y+0.13+0.055*sin(32*t),z+0.06,0.075,light);
      });
      break;
    case "flame":
      // Staggered, tapered tongues around a bright core remain legible from the side.
      arc(9,(a,_,i)=>{
        const height = 0.38 + 0.2*(1+cos(a*3));
        for(let k=0;k<6;k++) {
          const t=k/6, radius=0.23+0.12*t, size=0.2-0.021*k;
          dot(cos(a+t*0.48)*radius,-0.29+t*height,sin(a+t*0.48)*radius,size,k<2 && i%2 ? light : main);
        }
      });
      for(let i=0;i<6;i++) dot(0.06*sin(i),-0.26+i*0.14,0,0.36-i*0.05,light);
      break;
    case "ice": case "shadow": case "wall":
      for(let i=-4;i<=4;i++) {
        const h=form==="wall"?0.95:0.32+0.36*Math.abs(cos(i*1.9))+0.32*(1-Math.abs(i)/4);
        const x=i*0.11;
        box(x,(h-1)/2,0,0.115,h,0.12);
        box(x,h*0.27-0.5,0.075,0.084,h*0.54,0.05,light);
        if(form==="shadow") dot(x+0.045,h-0.39,0,0.07,light);
        if(form==="ice") box(x,h-0.47,0,0.052,0.12,0.08,light);
      }
      break;
    case "fist":
      box(0,0,0,0.79,0.57,0.58);
      for(let j=0;j<4;j++) box(-0.31+j*0.205,0.11,0.26,0.18,0.46,0.27,light);
      box(0.26,-0.17,0.29,0.44,0.19,0.24);
      break;
    case "wings":
      for(const dir of [-1,1]) for(let j=0;j<8;j++) {
        const x=(j+1)*0.055*dir;
        box(x,j*0.043,0,0.069,0.46-j*0.029,0.055);
        dot(x,j*0.032+0.19,0.03,0.067,light);
      }
      break;
    case "dragon":
      arc(38,(a,t)=>dot(0.31*sin(a),t-0.5,0.19*cos(a),0.064+t*0.145,t>0.72?light:main));
      box(0,0.42,0.25,0.33,0.19,0.37);
      for(const dir of [-1,1]) {
        dot(0.12*dir,0.46,0.43,0.07,light);
        box(0.12*dir,0.57,0.11,0.06,0.21,0.08,light);
      }
      break;
    case "smoke": case "petals": case "burst": case "stars":
      arc(19,(a,_,i)=>{
        const r=0.3+0.19*cos(7*a), x=r*cos(a), y=r*sin(a), z=0.21*sin(5*a), c=i%3?main:light;
        if(form==="burst") for(let k=2;k<=6;k++) dot(x*k/6,y*k/6,z*k/6,0.1-k*0.009,k<4?light:c);
        if(form==="smoke") dot(x,y,z,0.22+0.09*sin(3*a),c);
        if(form==="petals") box(x,y,z,0.074,0.044,0.088,c);
        if(form==="stars") {box(x,y,z,0.045,0.15,0.045,c); box(x,y,z,0.12,0.045,0.045,light);}
      });
      break;
    default:
      return propShape(form, main, light);
  }
  return out;
}
