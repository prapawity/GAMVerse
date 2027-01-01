import { isPhysicalProp } from "../../assets/signatures/sequence";
import { ART_LIFT, facingOf, placementOf } from "@gammyverse/shared";
import { suppliedMoveGeometry } from "../../assets/suppliedMoveGeometry";
import { cuesOf, signatureTime, sample, sequenceFor } from "../../assets/signatures/timeline";

type Pixel = { x:number; y:number; w:number; h:number; colour:string; depth:number; solid:boolean };
/** Project the same local voxels and animated pivots as the rig onto the map's oblique camera. */
export function suppliedSignatureEffect(id: string | undefined, elapsedS: number | undefined, rotation = 0) {
  if (elapsedS === undefined || !Number.isFinite(elapsedS) || elapsedS < 0) return;
  const sequence = sequenceFor(id);
  if (!sequence) return;
  const facing = facingOf(rotation), t = signatureTime(elapsedS), angle = facing*Math.PI/2;
  // personSprite mirrors the entire pose when facing east. Reflect the local X axis
  // after the layer turn, so projectiles stay on the same side as the casting hand.
  const mirror = facing === 1 ? -1 : 1;
  const c = Math.cos(angle), s = Math.sin(angle);
  const pixels: Pixel[] = [];
  for (const layer of sequence.layers) {
    const keys = cuesOf(layer, sequence), solid = isPhysicalProp(layer[0]);
    if (t <= keys[0]![0] || t >= keys[keys.length-1]![0]) continue;
    const k = sample(keys,t,10), sx = k[4]!, sy = k[8]!, sz = k[9]!;
    if (sx<=0 || sy<=0 || sz<=0) continue;
    const m = placementOf({turn:[k[5]!,k[6]!*mirror+angle,k[7]!*mirror]},[0,0,0]);
    const x0 = c*k[1]!*mirror+s*k[3]!, z0 = -s*k[1]!*mirror+c*k[3]!, y0 = z0-ART_LIFT*k[2]!;
    const ax = m[0]*sx, bx = m[1]*sy, cx = m[2]*sz;
    const ay = (m[6]-ART_LIFT*m[3])*sx, by = (m[7]-ART_LIFT*m[4])*sy, cy = (m[8]-ART_LIFT*m[5])*sz;
    for (const [x,y,z,w,h,d,colour] of suppliedMoveGeometry(layer)) {
      // Split elongated boxes along their long axis to preserve thin diagonal blades and rays.
      const length = Math.max(w,h,d), steps = Math.ceil(length/0.1);
      const dx = w===length?w/steps:0, dy = !dx && h===length?h/steps:0, dz = dx||dy?0:d/steps;
      const width = Math.abs(ax)*(dx||w)+Math.abs(bx)*(dy||h)+Math.abs(cx)*(dz||d);
      const height = Math.abs(ay)*(dx||w)+Math.abs(by)*(dy||h)+Math.abs(cy)*(dz||d);
      for(let i=0;i<steps;i++) {
        const f=i-(steps-1)/2, u=(x+f*dx)*mirror, v=y+f*dy, q=z+f*dz;
        pixels.push({x:x0+ax*u+bx*v+cx*q,y:y0+ay*u+by*v+cy*q,w:width,h:height,colour,solid,
          depth:z0+m[6]*sx*u+m[7]*sy*v+m[8]*sz*q});
      }
    }
  }
  if (pixels.length) return pixels.sort((a,b)=>a.depth-b.depth);
}

export function paintSignature(ctx: CanvasRenderingContext2D, pixels: readonly Pixel[], x:number, y:number, pxPerM:number, behind:boolean) {
  ctx.save();
  const opacity = ctx.globalAlpha;
  for (const p of pixels) {
    if ((p.depth<0)!==behind) continue;
    ctx.fillStyle = p.colour;
    const w = Math.max(1,p.w*pxPerM), h = Math.max(1,p.h*pxPerM);
    const left = Math.round(x+p.x*pxPerM-w/2), top = Math.round(y+p.y*pxPerM-h/2);
    if (p.solid) {
      ctx.globalAlpha = opacity;
      ctx.fillRect(left, top, w, h);
      continue;
    }
    const halo = Math.min(w,h)*0.42;
    ctx.globalAlpha = opacity*0.12;
    ctx.fillRect(left-halo,top-halo,w+2*halo,h+2*halo);
    ctx.globalAlpha = opacity*0.92;
    ctx.fillRect(left,top,w,h);
  }
  ctx.restore();
}
