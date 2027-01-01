import type { Box } from "./boxModelTypes";

/** Grounded toy creatures, +Z faces forward. Saddle surface is 1.04 m above ground. */
export function creatureMountBoxes(id: string, widthM: number): Box[] {
  return creatureMountParts(id, widthM).flatMap(part => part.boxes);
}

export const LEG_FRONT_M = 0.4, LEG_REAR_M = -0.52, LEG_BIPED_M = -0.25;
export function creatureMountParts(id: string, widthM: number) {
  const kind = id.replace("mount-", "");
  const coats: Record<string,string> = {horse:"#9a603f",raptor:"#498d75",triceratops:"#5d9298",rex:"#788e46",stegosaurus:"#59875d",elk:"#a67a50",bison:"#60483d",tiger:"#e79a39",wolf:"#7a8999",bear:"#715647",boar:"#8a6751",rhino:"#8d95a3",elephant:"#98a2ab",camel:"#c7a46e",ostrich:"#343d4b",panda:"#eff2e9",fox:"#dc7739",dragon:"#7263b0",griffin:"#d6a760",unicorn:"#e6dbe9"};
  Object.assign(coats, {zebra:"#ecece0",giraffe:"#d4a65e",crocodile:"#557954",gorilla:"#555966",pegasus:"#e6e2ed"});
  const coat=coats[kind] ?? "#9a603f", dark="#303640", ivory="#fff1d5", leather="#674039", gold="#e3bd62";
  const w=widthM*.78;
  const parts = new Map<string, Box[]>();
  const part = (joint: string) => {
    const boxes: Box[] = [];
    parts.set(joint, boxes);
    return (x:number,y:number,z:number,dx:number,dy:number,dz:number,c:string) => boxes.push([x,y,z,dx,dy,dz,c]);
  };
  const add = part("body"), head = part("head"), tail = part("tail");
  add(0,.48,-.1,w,.46,1.25,coat);
  add(0,.93,-.2,w*.72,.08,.65,leather);
  add(0,1.01,-.2,w*.8,.035,.52,gold);
  const bip=kind==="raptor"||kind==="rex"||kind==="ostrich";
  for(const side of [-1,1]) for(const z of bip ? [LEG_BIPED_M] : [LEG_REAR_M, LEG_FRONT_M]) {
    const key = (z > 0 ? "front" : "rear") + (side < 0 ? "L" : "R");
    const x = side*w*.36, thigh = part(key);
    thigh(x,.31,z,.16,.32,.18,coat);
    if (kind === "rex" || kind === "raptor") thigh(side*w*.39,.27,z-.03,w*.29,.41,.36,coat);
    part(key+"Shin")(x,.07,z,.145,.315,.15,coat);
    part(key+"Foot")(x,.02,z+.04,.18,.09,.27,dark);
  }
  const neck=["horse","elk","camel","unicorn","ostrich","zebra","pegasus"].includes(kind);
  head(0,.76,.5,w*.56,neck?.48:.3,.35,coat);
  head(0,neck?1.12:.9,.64,w*.63,.3,.48,coat);
  head(0,neck?1.11:.89,.91,w*.55,.14,.18,kind==="griffin"?gold:dark);
  for(const s of [-1,1]) {
    head(s*w*.33,neck?1.28:1.06,.79,.06,.065,.1,ivory);head(s*w*.36,neck?1.29:1.07,.82,.025,.04,.05,dark);
    head(s*w*.22,neck?1.38:1.17,.56,.12,.2,.13,coat);
  }
  // Dark pupils with a contrasting rim read from the front as well as in profile.
  for (const side of [-1, 1]) {
    const eyeY = neck ? 1.26 : 1.04;
    head(side * w * 0.21, eyeY, 0.9, 0.1, 0.12, 0.05, ivory);
    head(side * w * 0.21, eyeY, 0.935, 0.065, 0.09, 0.035, dark);
    add(side * w * 0.49, 0.57, -0.16, 0.055, 0.36, 0.46, leather);
    add(side * w * 0.52, 0.64, -0.16, 0.055, 0.09, 0.31, gold);
  }
  // Join the tail to the rump, and leave a clear seat between the two pommels.
  tail(0, 0.63, -0.76, 0.14, 0.17, 0.26, coat);
  tail(0, 0.58, -0.92, 0.13, 0.17, 0.3, coat);
  add(0, 1.022, -0.2, w * 0.64, 0.022, 0.41, "#82402b");
  if (kind === "rex" || kind === "raptor") {
    const jaw = kind === "rex" ? 0.68 : 0.44;
    head(0, 0.96, 0.97, w * jaw, 0.12, 0.37, coat);
    head(0, 0.89, 1.025, w * jaw, 0.07, 0.24, "#672a39");
    for (const side of [-1, 1]) {
      head(side * w * jaw * 0.4, 0.89, 1.15, 0.06, 0.08, 0.05, ivory);
    }
  }
  if (kind === "tiger" || kind === "bear" || kind === "panda") {
    head(0, 0.9, 0.95, w * 0.4, 0.17, 0.18, ivory);
    head(0, 0.98, 1.05, w * 0.17, 0.09, 0.06, dark);
  }
  if (kind === "boar") {
    head(0, 0.92, 1.01, 0.3, 0.15, 0.12, "#d69885");
    for (const side of [-1, 1]) head(side * 0.075, 0.95, 1.08, 0.05, 0.07, 0.03, dark);
  }
  if(["horse","unicorn","elk","camel","zebra","pegasus"].includes(kind)) {
    for(let i=0;i<4;i++) head(0,.83+i*.12,.39,.15,.14,.18,dark);
    tail(0,.4,-1,.16,.3,.16,dark);
  }
  if(["raptor","rex","stegosaurus","dragon","triceratops"].includes(kind)){
    tail(0,.5,-.96,w*.44,.23,.24,coat);
    if(bip) for(const s of [-1,1])add(s*w*.5,.65,.4,.13,.12,.35,coat);
    for (const z of [-0.71, -0.56, 0.19, 0.34]) add(0, 0.91, z, 0.12, 0.21, 0.13, kind === "dragon" ? gold : dark);
  }
  if(kind==="triceratops"){
    head(0,1.05,.39,w*.95,.42,.13,coat);
    for(const s of [-1,1])head(s*w*.23,1.12,.88,.09,.23,.11,ivory);
  }
  if(kind==="stegosaurus") for(let i=0;i<5;i++)for(const s of [-1,1])add(s*w*.3,.93,-.65+i*.22,.09,.27,.17,"#df9e65");
  if(kind==="elk")for(const s of [-1,1]){head(s*w*.26,1.37,.5,.08,.44,.08,ivory);head(s*w*.35,1.6,.5,w*.26,.08,.08,ivory);}
  if(kind==="bison"){add(0,.85,.24,w*.95,.32,.4,dark);for(const s of [-1,1])head(s*w*.48,1.1,.6,.1,.14,.16,ivory);}
  if(kind==="tiger")for(let i=0;i<5;i++)for(const s of [-1,1])add(s*(w/2+.005),.59,-.55+i*.22,.015,.29,.07,dark);
  if(kind==="panda"){for(const s of [-1,1]){head(s*w*.25,.98,.89,.17,.16,.025,dark);head(s*w*.23,1.17,.56,.15,.2,.13,dark);} add(0,.56,.38,w+.01,.28,.17,dark);}
  if(kind==="elephant"){head(0,.56,1,.19,.49,.17,coat);for(const s of [-1,1]){head(s*w*.4,.8,.55,.15,.48,.34,coat);head(s*w*.23,.8,.94,.075,.1,.25,ivory);}}
  if(kind==="rhino")head(0,1.07,.94,.15,.3,.15,ivory);
  if(kind==="boar")for(const s of [-1,1])head(s*w*.25,.9,.98,.08,.19,.08,ivory);
  if(kind==="camel")add(0,.92,-.5,w*.65,.24,.32,coat);
  if(kind==="fox"||kind==="wolf"){tail(0,.58,-.97,w*.5,.29,.23,kind==="fox"?ivory:coat);for(const s of [-1,1])head(s*w*.23,1.2,.56,.11,.24,.13,dark);}
  if(kind==="ostrich"){add(0,.7,-.28,w,.27,.7,dark);head(0,.83,.48,.14,.55,.15,"#d8ac91");}
  if (kind === "dragon" || kind === "griffin" || kind === "pegasus") for (const s of [-1, 1]) {
    const wing = part(s < 0 ? "wingL" : "wingR");
    wing(s*w*.48,1.07,-.3,w*.25,.08,.7,kind==="dragon"?"#bc83c0":ivory);
    wing(s*w*.55,1.13,-.35,w*.18,.08,.49,gold);
  }
  if(kind === "zebra") {
    for(let i=0;i<7;i++)for(const side of [-1,1])add(side*(w/2+.005),.49,-.62+i*.18,.02,.43,.065,dark);
    for(let i=0;i<4;i++)head(0,.82+i*.15,.42,w*.58,.065,.35,dark);
  }
  if(kind === "giraffe") {
    parts.get("head")!.length=0;
    head(0,.85,.48,w*.38,1.16,.28,coat);head(0,1.91,.67,w*.5,.28,.47,coat);
    head(0,1.93,.94,w*.42,.13,.15,dark);
    for(const side of [-1,1]) {head(side*w*.2,2.17,.53,.065,.24,.075,"#936a3c");head(side*w*.2,2.36,.53,.105,.07,.105,dark);head(side*w*.29,2.06,.53,.2,.09,.18,coat);head(side*w*.26,2.06,.83,.065,.065,.07,dark);}
    for(let i=0;i<6;i++)for(const side of [-1,1]) {add(side*(w/2+.005),.55+(i%2)*.15,-.57+i*.19,.025,.16,.13,"#94643d");head(side*w*.2,1.03+i*.17,.47,.035,.11,.16,"#94643d");}
  }
  if(kind === "crocodile") {
    head(0,.81,.94,w*.7,.16,.72,coat);head(0,.78,1.02,w*.68,.055,.5,ivory);
    for(let i=0;i<4;i++)add(0,.92,-.6+i*.24,.16,.16,.11,dark);
    for(const side of [-1,1])head(side*w*.24,.98,.92,.09,.09,.15,"#bed45e");
    tail(0,.56,-1,w*.42,.13,.35,coat);
  }
  if(kind === "gorilla") {
    parts.get("tail")!.length=0;
    add(0,.63,.16,w*.92,.48,.61,coat);add(0,.83,.2,w*.68,.2,.38,"#787b83");head(0,.89,.9,w*.62,.26,.14,"#9d9a92");
    for(const side of [-1,1]){
      const arm=parts.get(side<0?"frontL":"frontR")!;arm.length=0;
      arm.push([side*w*.45,.29,.32,w*.38,.57,.35,coat],[side*w*.47,.65,.28,w*.41,.25,.39,coat]);
      const shin=parts.get(side<0?"frontLShin":"frontRShin")!;shin.length=0;shin.push([side*w*.45,.06,.38,w*.31,.32,.3,coat]);
      const hand=parts.get(side<0?"frontLFoot":"frontRFoot")!;hand.length=0;hand.push([side*w*.45,.02,.44,w*.33,.16,.54,dark]);
      for(let i=0;i<3;i++)hand.push([side*w*.45+(i-1)*.065,.03,.72,.055,.11,.06,"#72747b"]);
      head(side*w*.2,1.13,.95,.15,.07,.055,dark);
    }
  }
  if(kind === "pegasus") {
    for(const side of [-1,1]) {const wing=parts.get(side<0?"wingL":"wingR")!;for(let i=0;i<4;i++)wing.push([side*w*(.4+i*.045),1.1,-.3-i*.12,w*.24,.055,.3,i%2?ivory:"#bec8e2"]);}
  }
  if (kind === "unicorn") {
    head(0, 1.4, 0.73, 0.11, 0.25, 0.11, gold);
    head(0, 1.65, 0.73, 0.055, 0.12, 0.06, ivory);
    for (let i = 0; i < 4; i++) head(0, 0.86 + i * 0.14, 0.32, 0.2, 0.15, 0.16, i % 2 ? "#81ced9" : "#cd8add");
  }
  add(0,.51,.29,w*.63,.18,.25,ivory);
  add(0,.85,-.2,w*.5,.08,.4,leather);
  return Array.from(parts, ([joint, boxes]) => ({ joint, boxes }));
}
