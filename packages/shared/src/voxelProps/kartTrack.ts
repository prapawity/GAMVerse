import { KART_WIDTH_M, KART_DEPTH_M, KART_RADIUS_X_M, KART_RADIUS_Z_M, KART_TRACK_WIDTH_M } from '../kart.js';
import { VOXELS_PER_M as V } from './voxelGrid.js';
import type { VoxelPropDef } from './voxelPropTypes.js';
const WHITE = '#fff4df', ASPHALT = '#39434e', GOLD = '#ffc951';
const CURB_WIDTH_M = .4, LINE_WIDTH_M = .1, DASH_LENGTH_M = 1.2;
const START_X_M = -KART_RADIUS_X_M;
export const KART_TRACK:VoxelPropDef={
 asset:'activity-kart',label:'Kart circuit',group:'Activities',
 size:[KART_WIDTH_M*V,24,KART_DEPTH_M*V],collision:false,editorRole:'map-component',
 build(g){
  g.box(0,0,0,KART_WIDTH_M*V,1,KART_DEPTH_M*V,(x,_,z)=>{
   const px=x/V-KART_WIDTH_M/2,pz=z/V-KART_DEPTH_M/2;
   const radius=Math.hypot(px/KART_RADIUS_X_M,pz/KART_RADIUS_Z_M);
   const gradient=Math.hypot(px/(KART_RADIUS_X_M*KART_RADIUS_X_M),pz/(KART_RADIUS_Z_M*KART_RADIUS_Z_M));
   const distance=gradient>.001?Math.abs(radius-1)*radius/gradient:100;
   const theta=Math.atan2(px/KART_RADIUS_X_M,pz/KART_RADIUS_Z_M);
   const arcM=(theta+Math.PI)*15;
   if(distance>KART_TRACK_WIDTH_M/2){
    if(Math.abs(px)<3 && Math.abs(pz)<2)return (Math.floor(px+3)+Math.floor(pz+2))%2?WHITE:'#253744';
    if(Math.abs(px)<2.5 && Math.abs(Math.abs(pz)-7+Math.abs(px)*.65)<.35)return GOLD;
    if(Math.abs(px)<4 && Math.abs(Math.abs(pz)-11)<.18)return '#b8d281';
    return Math.floor(pz/3)%2?'#47834b':'#4c8a50';
   }
   if(px < -8 && Math.abs(pz)<.4)return (Math.floor((px+16)*2)+Math.floor((pz+.4)*4))%2?WHITE:'#202c39';
   if(distance>KART_TRACK_WIDTH_M/2-CURB_WIDTH_M)return Math.floor(arcM/.7)%2?'#e15745':WHITE;
   if(distance>KART_TRACK_WIDTH_M/2-CURB_WIDTH_M-LINE_WIDTH_M)return WHITE;
   if(px < -9 && pz < -.8 && pz > -5.5){
    const row=(-pz-1)%2, lane=(px-START_X_M+2.2)%1.4;
    if(row<.08 || (row<1.1 && (lane<.08 || lane>1.25)))return WHITE;
   }
   if(distance<LINE_WIDTH_M && Math.floor(arcM/DASH_LENGTH_M)%2)return '#d8d5c6';
   const corner=((theta+Math.PI*2)%(Math.PI/2)),arrow=corner<.12;
   if(arrow && distance>1.3 && distance<1.6)return GOLD;
   return ASPHALT;
  });
  for(const side of [-1,1]){
   const x=(KART_WIDTH_M/2+side*5)*V,z=KART_DEPTH_M/2*V;
   g.box(x,1,z,x+1,24,z+1,'#dce3cf');
   g.box(x+1,14,z,x+17,24,z+1,(px,py)=>((Math.floor((px-x)/4)+Math.floor((py-14)/4))%2?WHITE:'#253744'));
  }
 }
};
