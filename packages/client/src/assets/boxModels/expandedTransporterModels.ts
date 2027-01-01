import type { Box } from "./boxModelTypes";

type Part = { joint: string; boxes: Box[] };
const DARK = "#253443", TIRE = "#242d35", SILVER = "#b5cad3", GLASS = "#71c6d9", WHITE = "#e9ebe5";
const WHEEL_RADIUS_M = 0.22, WHEEL_DEPTH_M = 0.16;

/** The same parts feed the static catalog, 3D joints and finite 2D animation frames. */
export function poweredTransporterParts(id: string, widthM: number): Part[] {
  const body: Box[] = [], parts: Part[] = [{ joint: "body", boxes: body }];
  const add = (x: number,y: number,z: number,w: number,h: number,d: number,c: string) => body.push([x,y,z,w,h,d,c]);
  const wheel = (joint: string, x: number, z: number, radiusM = WHEEL_RADIUS_M) => {
    const boxes: Box[] = [];
    // A stepped tire and contrasting radial spokes make rotation readable from all four map views.
    for (let i=0;i<8;i++) {
      const angle = i*Math.PI/4, y=WHEEL_RADIUS_M+Math.sin(angle)*radiusM*.68, zz=z+Math.cos(angle)*radiusM*.68;
      boxes.push([x,y-radiusM*.31,zz,WHEEL_DEPTH_M,radiusM*.62,radiusM*.62,TIRE]);
    }
    boxes.push([x,WHEEL_RADIUS_M-.065,z,WHEEL_DEPTH_M+.02,.13,.13,SILVER]);
    boxes.push([x,WHEEL_RADIUS_M-.025,z,WHEEL_DEPTH_M+.03,.05,radiusM*1.55,WHITE]);
    boxes.push([x,WHEEL_RADIUS_M-radiusM*.78,z,WHEEL_DEPTH_M+.03,radiusM*1.55,.05,SILVER]);
    parts.push({joint,boxes});
  };
  if(id.startsWith("car-")) {
    const color = ({"car-city-compact":"#e0b43d","car-grand-tourer":"#377fa5","car-rally-buggy":"#de5c3b","car-explorer-pickup":"#477962","car-retro-roadster":"#9c4c6f"} as Record<string,string>)[id] ?? WHITE;
    const buggy=id==="car-rally-buggy", pickup=id==="car-explorer-pickup", retro=id==="car-retro-roadster", compact=id==="car-city-compact";
    const bottom=buggy?.34:.26, bodyTop=pickup?.67:retro?.5:.56, wheelX=widthM/2-.09;
    for(const side of [-1,1]) for(const front of [-1,1]) wheel(`wheel${side<0?"L":"R"}${front>0?"F":"B"}`,side*wheelX,front*.72,buggy?.25:.22);
    const bodyWidth=buggy?widthM*.55:widthM-.18;
    add(0,bottom,-.08,bodyWidth,bodyTop-bottom,compact?1.62:pickup?2.02:1.92,color);
    add(0,bottom+.04,.91,widthM*(buggy?.46:retro?.67:.7),bodyTop-bottom-.015,.27,color);
    add(0,bodyTop,.58,widthM*(buggy?.48:retro?.54:.8),.08,compact?.48:retro?.89:.75,color);
    for(const side of [-1,1]) {
      add(side*(widthM*.42),bottom+.1,0,buggy?.07:.09,.11,1.82,buggy?SILVER:color);
      add(side*widthM*.39,bodyTop-.04,.67,widthM*(buggy?.16:.18),.12,.57,color);
      add(side*widthM*.39,bodyTop-.04,-.72,widthM*(buggy?.16:.18),.12,.54,color);
    }
    add(0,bodyTop+.02,.27,widthM*.72,.23,.065,GLASS);
    add(0,bodyTop+.24,.27,widthM*.72,.04,.08,DARK);
    add(0,bodyTop+.01,-.2,widthM*.68,.045,.67,DARK);
    for(const side of [-1,1]) {
      add(side*widthM*.31,bodyTop,-.42,.12,.22,.12,DARK);
      add(side*widthM*.2,bodyTop,-.27,widthM*.25,.17,.29,DARK);
      add(side*widthM*.2,bodyTop+.17,-.38,widthM*.24,.17,.1,DARK);
      add(side*widthM*.25,bodyTop-.03,1.055,.2,.075,.04,retro?"#fff1bc":WHITE);
      add(side*widthM*.28,bodyTop-.06,-1.055,.18,.08,.04,"#df554c");
      add(side*widthM*.48,bodyTop+.04,.23,.08,.09,.17,color);
    }
    add(0,bottom+.025,1.07,widthM*.82,.09,.05,SILVER);
    add(0,bottom+.025,-1.07,widthM*.82,.09,.05,DARK);
    if(compact) {
      add(0,bodyTop+.02,-.75,widthM*.6,.27,.24,color);add(0,bodyTop+.29,-.75,widthM*.58,.04,.24,WHITE);
      add(0,bodyTop+.025,.68,.22,.025,.48,DARK);add(0,bodyTop-.04,1.07,.34,.08,.035,DARK);
      for(const side of [-1,1])add(side*widthM*.44,bodyTop-.1,-.05,.025,.09,.45,WHITE);
    }
    if(pickup) {
      add(0,bodyTop-.14,-.72,widthM*.78,.08,.56,"#6c5340");
      for(const side of [-1,1]){add(side*widthM*.38,bodyTop-.02,-.72,.07,.3,.6,color);add(side*widthM*.34,bodyTop+.13,-.39,.07,.29,.07,DARK);add(side*widthM*.24,bodyTop+.37,-.39,.14,.1,.1,WHITE);}
      add(0,bodyTop+.13,-1,.78,.08,.06,color);add(0,bodyTop+.35,-.39,widthM*.78,.07,.07,DARK);
      add(0,bodyTop-.13,1.06,widthM*.58,.19,.055,SILVER);for(let i=0;i<5;i++)add((i-2)*.1,bodyTop-.12,1.095,.04,.16,.035,DARK);
    }
    if(buggy) {
      // Exposed engine, tall roll cage and lamps distinguish the buggy from road cars.
      add(0,bodyTop+.02,-.77,widthM*.46,.24,.36,DARK);for(let i=0;i<4;i++)add((i-1.5)*.12,bodyTop+.24,-.77,.06,.07,.34,SILVER);
      for(const side of [-1,1]) {
        add(side*widthM*.31,bodyTop+.05,-.35,.065,.48,.065,DARK);add(side*widthM*.31,bodyTop+.05,.24,.065,.48,.065,DARK);
        add(side*widthM*.31,bodyTop+.5,-.05,.065,.055,.64,DARK);add(side*widthM*.31,bodyTop+.42,.22,.09,.1,.08,WHITE);
        add(side*widthM*.2,bodyTop+.09,.66,.14,.14,.09,WHITE);add(side*widthM*.42,.25,-.1,.09,.09,.7,SILVER);
      }
      add(0,bodyTop+.5,.22,widthM*.65,.06,.06,DARK);add(0,bodyTop+.085,.68,.3,.035,.35,WHITE);
      add(0,bodyTop+.12,.68,.05,.025,.22,DARK);
    }
    if(id==="car-grand-tourer") {
      add(0,bodyTop+.17,-.91,widthM*.93,.055,.22,DARK);
      for(const side of [-1,1]) {add(side*.19,bodyTop+.09,.65,.1,.02,.76,WHITE);add(side*.19,bodyTop+.025,-.7,.1,.02,.3,WHITE);add(side*widthM*.35,bodyTop-.12,1.045,.25,.05,.075,WHITE);}
      add(0,bodyTop-.08,1.08,widthM*.56,.09,.035,DARK);add(0,bodyTop+.025,.1,.25,.025,.12,SILVER);
    }
    if(retro) {
      add(0,bodyTop-.12,.95,widthM*.45,.16,.05,SILVER);
      for(const side of [-1,1]){add(side*widthM*.4,bodyTop-.08,.65,.16,.13,.77,color);add(side*widthM*.4,bodyTop-.08,-.74,.16,.13,.55,color);add(side*widthM*.32,bodyTop+.04,.91,.19,.15,.1,"#fff1bc");add(side*widthM*.37,.31,.1,.055,.055,.75,SILVER);}
      for(let i=0;i<5;i++)add((i-2)*.075,bodyTop-.1,1.01,.025,.15,.025,DARK);
      add(0,bodyTop+.06,-.82,.28,.2,.18,DARK);add(0,bodyTop+.08,-.92,.18,.14,.04,SILVER);
    }
  } else if(id.startsWith("bike-")) {
    const color=({"bike-street":"#cf483f","bike-cruiser":"#373b55","bike-dirt":"#75a643","bike-scooter":"#e7b756","bike-touring":"#4585b8"} as Record<string,string>)[id] ?? WHITE;
    const cruiser=id==="bike-cruiser", dirt=id==="bike-dirt", scooter=id==="bike-scooter", touring=id==="bike-touring";
    wheel("wheelLF",0,.77,dirt?.26:.23);wheel("wheelLB",0,-.73,dirt?.26:.23);
    add(0,.28,-.05,.22,.13,1.4,DARK);add(0,.4,.16,widthM*.6,.21,.49,color);
    add(0,.59,-.32,widthM*.62,.09,.63,DARK);add(0,.35,-.16,.24,.21,.28,SILVER);
    add(0,.44,.67,.09,cruiser?.29:.38,.09,SILVER);add(0,cruiser?.74:.84,.65,widthM,.065,.08,DARK);
    add(0,.69,.79,.17,.13,.09,WHITE);add(0,.46,-.96,.12,.07,.04,"#e8554b");
    for(const side of [-1,1]) {add(side*.115,.2,.65,.045,.39,.1,SILVER);add(side*.14,.25,-.65,.055,.27,.09,SILVER);add(side*widthM*.34,.28,-.37,.08,.065,.66,SILVER);}
    for(const side of [-1,1]){add(side*.19,.31,-.42,.075,.08,.74,SILVER);add(side*.17,.49,.08,.06,.1,.32,DARK);}
    if(scooter) {
      add(0,.29,0,widthM*.67,.07,1.2,color);add(0,.35,.56,widthM*.77,.43,.14,color);add(0,.68,.65,.33,.19,.06,GLASS);
      add(0,.42,-.66,widthM*.78,.19,.43,color);add(0,.6,-.73,widthM*.7,.055,.33,WHITE);add(0,.77,.65,.21,.1,.07,WHITE);
      for(const side of [-1,1])add(side*widthM*.35,.42,-.68,.03,.12,.3,SILVER);
    }
    if(dirt) {
      add(0,.58,.77,widthM*.7,.055,.56,color);add(0,.7,-.66,widthM*.7,.055,.52,color);add(0,.68,.2,.23,.13,.31,WHITE);
      add(0,.82,.62,.27,.21,.07,WHITE);add(0,.86,.67,.04,.12,.025,DARK);
      for(const side of [-1,1]){add(side*.09,.3,.69,.07,.48,.07,"#bba64c");add(side*widthM*.29,.5,-.08,.04,.25,.31,color);add(side*widthM*.31,.55,-.07,.025,.12,.19,WHITE);}
    }
    if(touring) {for(const side of [-1,1])add(side*widthM*.36,.37,-.58,.22,.32,.48,color);add(0,.79,.58,.38,.31,.07,GLASS);add(0,.65,-.77,.42,.2,.27,DARK);}
    if(cruiser) {
      add(0,.65,-.59,.3,.18,.09,DARK);add(0,.35,.12,.31,.08,.4,SILVER);
      add(0,.45,.17,.37,.25,.37,color);add(0,.78,.73,.23,.17,.12,SILVER);add(0,.82,.8,.16,.1,.04,"#fff1bc");
      for(const side of [-1,1]){add(side*.13,.25,.69,.06,.48,.09,SILVER);add(side*.22,.25,-.45,.075,.075,.87,SILVER);add(side*.26,.48,-.63,.19,.22,.28,"#654a3b");}
    }
    if(id==="bike-street") {
      add(0,.55,.48,.38,.27,.39,color);add(0,.77,.53,.3,.18,.16,GLASS);add(0,.58,.72,.28,.08,.04,WHITE);
      for(const side of [-1,1]){add(side*.17,.45,.07,.09,.24,.44,color);add(side*.2,.51,.13,.025,.11,.26,WHITE);}
      add(0,.57,-.79,.35,.08,.35,color);
    }
  } else if(id.startsWith("aircraft-")) {
    const heli=id==="aircraft-helicopter", blimp=id==="aircraft-airship", jet=id==="aircraft-jet", biplane=id==="aircraft-biplane";
    const color=heli?"#439c82":blimp?"#d5bb86":jet?"#5378a8":biplane?"#c45646":"#e2cb4c";
    if(blimp) {
      // Nine cross sections taper both ends of the gas envelope.
      for(let i=0;i<9;i++) {
        const z=(i-4)*.24, round=Math.sqrt(Math.max(.08,1-(z/1.1)**2));
        add(0,1.05-round*.26,z,widthM*round,.52*round,.25,color);
        add(0,1.05-round*.42,z,widthM*round*.72,.84*round,.25,i===2||i===6?"#8c6841":color);
      }
      add(0,.24,.08,.48,.22,.8,DARK);add(0,.4,.28,.43,.16,.31,GLASS);add(0,.22,.08,.53,.06,.81,"#8c6841");
      for(const side of [-1,1]) {add(side*.18,.55,-.15,.035,.2,.035,SILVER);add(side*.18,.55,.3,.035,.2,.035,SILVER);add(side*widthM*.42,.73,-.72,widthM*.18,.06,.5,"#886340");}
      add(0,1.17,-.82,.07,.27,.35,"#886340");
      for(const side of [-1,1]){add(side*widthM*.48,1,-.05,.035,.2,.48,WHITE);add(side*widthM*.5,1.04,-.05,.04,.065,.31,"#8c6841");}
    }else if(heli){
      add(0,.31,.16,.69,.41,.91,color);add(0,.36,.66,.53,.32,.25,color);add(0,.4,.85,.34,.24,.19,color);add(0,.55,.69,.46,.22,.26,GLASS);
      add(0,.46,-.61,.13,.15,.88,color);add(0,.6,-1,.08,.32,.21,color);
      for(const side of [-1,1]) {add(side*.355,.43,.11,.025,.2,.3,GLASS);add(side*.36,.35,.12,.025,.065,.66,WHITE);add(side*.3,.69,-.08,.1,.08,.26,DARK);}
      for(const side of [-1,1]) {add(side*.35,.12,.1,.065,.065,1.18,DARK);add(side*.29,.16,.13,.05,.2,.06,SILVER);}
      add(0,.72,0,.09,.23,.09,DARK);
      parts.push({joint:"rotor",boxes:[[0,.96,0,widthM,.045,.09,DARK],[0,.96,0,.09,.045,widthM*.9,DARK],[0,.96,0,.16,.08,.16,SILVER]]});
      parts.push({joint:"tailRotor",boxes:[[.09,.65,-.96,.04,.055,.4,WHITE],[.09,.49,-.96,.04,.38,.055,WHITE]]});
    }else{
      if(jet) {
        add(0,.29,-.22,.5,.31,1.42,color);
        for(let i=0;i<4;i++)add(0,.34+i*.008,.52+i*.15,.43-i*.095,.22-i*.035,.17,color);
        for(const side of [-1,1]) for(let section=0;section<5;section++) {
          const x=side*(.18+section*widthM*.075),z=-.12-section*.12;
          add(x,.39,z,widthM*.16,.065,.56-section*.065,color);
        }
        for(const side of [-1,1]) {add(side*.24,.27,-.55,.13,.17,.22,DARK);add(side*.3,.465,-.43,.13,.018,.25,WHITE);}
      } else {
        add(0,.29,-.08,.38,.31,1.54,color);add(0,.33,.79,.29,.22,.25,color);add(0,.38,.96,.19,.13,.14,color);
        add(0,.41,-.1,widthM,.065,.36,color);
        for(const side of [-1,1]) {add(side*widthM*.33,.48,-.1,.16,.018,.3,WHITE);add(side*widthM*.33,.5,-.1,.075,.018,.16,DARK);}
      }
      add(0,.42,.26,.35,.22,.55,GLASS);
      add(0,.41,-.85,widthM*.48,.055,.27,color);add(0,.44,-.86,.07,.36,.23,color);
      if(biplane) {add(0,.94,-.03,widthM,.065,.38,color);for(const side of [-1,1]){for(const z of [-.15,.13])add(side*widthM*.36,.47,z,.045,.48,.045,DARK);add(side*widthM*.33,1.01,-.03,.17,.018,.31,WHITE);add(side*widthM*.33,1.03,-.03,.08,.018,.15,DARK);}}
      if(jet)for(const side of [-1,1]){add(side*.22,.28,-.88,.2,.22,.32,DARK);add(side*.22,.32,-1.06,.12,.12,.025,"#f8ad58");}
      else parts.push({joint:"propeller",boxes:[[0,.32,1.04,.085,.58,.06,DARK],[0,.57,1.04,.64,.08,.06,DARK],[0,.56,1.065,.14,.12,.04,SILVER]]});
      for(const side of [-1,1])add(side*.27,.12,.34,.09,.18,.18,DARK);
    }
    const lightX=heli?.31:blimp?.24:jet?widthM*.465:widthM/2-.06;
    const lightY=heli?.72:blimp?.35:jet?.455:biplane?1.005:.475;
    const lightZ=heli?0:blimp?.4:jet?-.6:-.1;
    for(const side of [-1,1])add(side*lightX,lightY,lightZ,.065,.065,.1,side<0?"#ea6060":"#8fe3b0");
  }
  return parts;
}
