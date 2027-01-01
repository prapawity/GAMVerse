import type { Block } from "../suppliedMoveGeometry";
import type { PropForm } from "./sequence";

const STEEL = "#445065", EDGE = "#e1f2ff", LEATHER = "#432831", INK = "#1c192a";
const SIDES = [-1, 1] as const;
const TURN = 2 * Math.PI;

/** Local origin is the handle, or the centre of a free-moving object. */
export function propShape(form: PropForm, main: string, accent: string): Block[] {
  const parts: Block[] = [];
  const box = (x:number,y:number,z:number,w:number,h:number,d:number,c=main) =>
    parts.push([x,y,z,w,h,d,c]);
  const dot = (x:number,y:number,z:number,r:number,c=main) => box(x,y,z,r,r,r,c);
  const handle = (length: number) => {
    box(0,length/2-.16,0,.07,length,.07,LEATHER);
    for(let i=0;i<4;i++) box(0,-.13+i*.067,0,.082,.027,.082,i===0?accent:STEEL);
  };
  switch (form) {
    case "staff":
    case "naginata":
    case "mace":
      handle(form==="mace" ? .76 : 1.1);
      box(0,.52,0,.095,.51,.095);
      if (form==="staff") {
        for(const y of [-.15,.83,.93]) dot(0,y,0,.125,accent);
      } else if (form==="mace") {
        box(0,.72,0,.28,.53,.28);
        for (const y of [.54,.71,.88]) {
          box(0,y,0,.43,.06,.07,accent);
          box(0,y,0,.07,.06,.43,accent);
        }
      } else {
        for(let i=0;i<7;i++) {
          const z=.008*i*i;
          box(0,.95+.075*i,z,.068,.105,.19-i*.014,accent);
          box(0,.95+.075*i,z+.092-i*.007,.078,.1,.035,EDGE);
        }
      }
      break;
    case "slingshot":
      handle(.36);
      for(const s of SIDES) for(let i=0;i<5;i++) {
        dot(s*(i+1)*.052,.2+i*.055,0,.089);
        box(s*(i+1)*.052,.42,-.48+i*.115,.035,.04,.135,accent);
      }
      dot(0,.42,-.53,.13,LEATHER);
      break;
    case "heart":
      for (let i=0;i<6;i++) box(0,-.38+i*.116,0,.13+Math.min(i,4)*.19,.123,.15);
      for (const s of SIDES) box(s*.21,.31,0,.31,.15,.15);
      box(-.23,.21,.085,.14,.082,.04,accent);
      break;
    case "palm":
      box(0,0,0,.48,.45,.16);
      for(let i=0;i<4;i++) {
        const h=[.34,.42,.38,.28][i]!;
        box(i*.12-.18,.21+h/2,0,.103,h,.13);
        box(i*.12-.18,.19+h,.068,.075,.07,.02,accent);
      }
      box(-.3,.01,.05,.14,.29,.15);
      box(0,-.32,0,.31,.2,.15,accent);
      break;
    case "cannon":
      box(0,0,.44,.31,.3,.88);
      box(0,0,.44,.24,.39,.88);
      for (const z of [.14,.83]) box(0,0,z,.4,.41,.1,accent);
      box(0,0,.895,.22,.22,.04,INK);
      box(0,-.22,.09,.12,.22,.15,LEATHER);
      break;
    case "magma":
      dot(0,0,0,.62,accent);
      for(const s of SIDES) for(let i=0;i<7;i++) {
        const angle=i*TURN/7+s*.35;
        dot(.31*Math.sin(angle),.31*Math.cos(angle),s*.22,i%3===0?.27:.22,i%2?main:INK);
      }
      break;
    case "iceBird":
      box(0,0,0,.23,.23,.78);
      box(0,.09,.36,.2,.18,.24,accent);
      box(0,.07,.52,.11,.09,.16);
      for (const s of SIDES) for(let i=0;i<6;i++)
        box(s*(.15+.1*i),i*.06,-i*.05,.115,.09,.65-i*.06,i%2?main:accent);
      break;
    case "rubberFist":
      box(0,0,-.42,.19,.19,.84,accent);
      box(0,0,0,.49,.38,.43);
      for(let i=0;i<4;i++) box(i*.126-.19,.06,.19,.115,.29,.15,i===0?accent:main);
      box(-.19,-.115,.16,.22,.16,.17,accent);
      break;
    case "seal":
      for(let i=-4;i<=4;i++) box(0,i*.1,0,.56-.11*Math.abs(i),.105,.08,main);
      dot(0,.13,.05,.11,accent);
      break;
    case "gear":
      box(0,0,0,.48,.085,.21,LEATHER);
      box(0,.015,-.15,.27,.18,.17,STEEL);
      for(const side of SIDES) {
        const x = side*.248;
        box(x,-.025,0,.137,.155,.46);
        box(x,.074,-.04,.104,.069,.38,accent);
        for(const z of [-.16,.13]) box(x,-.015,z,.15,.216,.032,INK);
        for(const y of [-.068,-.01]) box(x,y,.24,.103,.028,.027,EDGE);
      }
      break;
    case "horn":
      for(let i=0;i<11;i++) {
        const size = .29-i*.022;
        dot(0,.061*i,.004*i*i,size,i<3?main:accent);
      }
      break;
    case "boxGlove":
      box(0,0,-.105,.27,.235,.2);
      box(0,0,-.19,.276,.24,.045,accent);
      box(0,0,.095,.34,.31,.26);
      box(0,.055,.1,.285,.27,.32);
      box(-.15,-.045,.025,.13,.16,.22,accent);
      box(0,.195,.14,.196,.026,.09,accent);
      break;
    case "launcher": case "grenade":
      for(let i=0;i<8;i++) {
        const a=i*TURN/8, x=Math.cos(a)*.18, y=Math.sin(a)*.18;
        if (form==="grenade") {
          for(let j=0;j<4;j++) box(x,y,j*.118-.18,.122,.122,.102,j===3?accent:main);
        } else {
          box(x,y,0,.113,.113,.59,main);
          box(x,y,.31,.12,.12,.067,accent);
          box(x,y,.35,.078,.078,.022,INK);
        }
      }
      box(0,0,0,.28,.28,.56,STEEL);
      box(0,.268,-.12,.08,.1,.28,accent);
      box(0,0,.282,.158,.158,.03,INK);
      break;
    case "flail":
      for(let i=-3;i<=3;i++) {
        const size=.72-.042*i*i;
        box(0,i*.097,0,size,.105,size);
      }
      for(let axis=0;axis<3;axis++) for(let i=0;i<8;i++) {
        const a=i*TURN/8;
        for(let j=0;j<4;j++) {
          const u=(.35+j*.052)*Math.cos(a), v=(.35+j*.052)*Math.sin(a);
          dot(axis===0?0:u,axis===1?0:axis===0?u:v,axis===2?0:v,.124-j*.03,accent);
        }
      }
      break;
    case "starShield":
      for(let i=-12;i<=12;i++) {
        const y=i*.04;
        for(const [r,z,c] of [[.5,0,main],[.413,.035,EDGE],[.338,.065,main],[.247,.09,"#1d487c"]] as const) {
          if(Math.abs(y)<r) box(0,y,z,2*Math.sqrt(r*r-y*y),.045,.055,c);
        }
      }
      for(let arm=0;arm<5;arm++) {
        const a=arm*TURN/5;
        for(let j=0;j<6;j++) dot(.036*j*Math.sin(a),.036*j*Math.cos(a),.134,.11-j*.016,EDGE);
      }
      break;
    case "giant": case "soldier": case "shade": {
      const giant = form === "giant", shade = form === "shade";
      const y = giant ? .51 : 0;
      const armour = giant ? "#854539" : INK;
      box(0,y+.04,0,.29,.36,.19);
      box(0,y+.16,0,.41,.15,.22);
      box(0,y+.32,.045,.205,.21,.19);
      box(0,y+.29,.115,.16,.13,.1,armour);
      box(0,y+.27,.172,.137,.035,.027,accent);
      for(const side of SIDES) {
        box(side*.055,y+.35,.15,.06,.035,.04,accent);
        box(side*.133,y+.145,.11,.19,.117,.065,armour);
        box(side*.237,y+.125,0,.13,.18,.19);
        box(side*.275,y+.04,.045,.107,.21,.14,armour);
        box(side*.27,y-.06,.12,.12,.12,.2);
        if (shade) {
          for(let i=0;i<7;i++) dot(side*(.24+.026*i),y+.11+.057*i,-i*.055,.14-.012*i,i===6?accent:main);
        } else {
          box(side*.1,y-.208,0,.13,.27,.145);
          box(side*.114,y-.39,-.02,.102,.2,.123,armour);
          box(side*.114,y-.47,.02,.13,.074,.21);
        }
        if (!giant) {
          box(side*.114,y+.395,-.035,.05,.19,.055,accent);
          box(side*.23,y+.21,0,.185,.085,.19,accent);
        }
      }
      if (giant) {
        for(let j=0;j<4;j++) box(0,y+.06-j*.049,.095,.155,.029,.045,accent);
      } else if (!shade) {
        box(.27,y+.21,.24,.045,.69,.045,accent);
        box(.27,y+.012,.24,.2,.038,.055,STEEL);
        box(0,y-.08,-.123,.4,.61,.059,main);
      } else {
        for(let j=0;j<8;j++) dot(.11*Math.sin(j*.7),y-.1-j*.05,-.04*j,.25-j*.021,main);
      }
      break;
    }
    case "pistol": case "rifle": {
      const long = form === "rifle", length = long ? .96 : .46;
      box(0,-.01,0,.095,.29,.1,LEATHER);
      box(0,.13,.1,.135,.15,.42);
      box(0,.2,.1,.14,.04,.42,accent);
      box(0,.14,length/2,.08,.08,length,STEEL);
      box(0,.14,length,.125,.125,.09,INK);
      box(0,.14,length+.05,.07,.07,.025,accent);
      box(0,0,.145,.045,.035,.22,STEEL);
      if (long) {
        box(0,.085,-.26,.12,.19,.33);
        box(0,.02,.29,.1,.28,.13,INK);
        box(0,.28,.08,.085,.085,.34,INK);
        box(0,.28,.25,.11,.11,.03,accent);
        for(let i=0;i<5;i++) box(0,.14,.4+i*.07,.14,.16,.04);
      }
      break;
    }
    case "sword": case "kunai": {
      const short = form === "kunai";
      handle(.33);
      box(0,.16,0,short?.14:.31,.055,.12,accent);
      for(let i=0;i<10;i++) {
        const w = short ? .05+.16*(1-Math.abs(i-4)/6) : .11-.017*Math.max(0,i-6);
        const x = short ? 0 : .0007*i*i;
        const step = short ? .046 : .088;
        box(x,.205+i*step,0,w,step+.01,.055);
        box(x-w/2,.205+i*step,0,.026,step+.01,.06,EDGE);
      }
      if(short) for(let i=0;i<12;i++) dot(.06*Math.cos(i*TURN/12),-.2+.06*Math.sin(i*TURN/12),0,.036,STEEL);
      break;
    }
    case "tonfa":
      box(0,0,.09,.075,.075,.28,LEATHER);
      box(0,.19,.21,.11,.91,.11);
      for(const y of [-.26,.09,.64]) box(0,y,.21,.14,.05,.14,accent);
      break;
    case "trident":
      handle(1.02);
      box(0,.79,0,.5,.07,.09,accent);
      for(const side of [-1,0,1]) {
        const h = side ? .27 : .42;
        box(.22*side,.8+h/2,0,.065,h,.065);
        for(let j=0;j<3;j++) box(.22*side,.8+h+j*.037,0,.14-j*.04,.04,.075,accent);
      }
      break;
    case "hammer": case "axe":
      handle(.94);
      if(form==="hammer") {
        box(0,.72,0,.57,.33,.29);
        for(const side of SIDES) {
          box(side*.29,.72,0,.065,.29,.26,accent);
          box(0,.72,side*.15,.19,.19,.035,STEEL);
          box(0,.72,side*.17,.08,.12,.02,accent);
        }
      } else {
        box(0,.66,0,.29,.21,.11);
        for(let i=0;i<6;i++) box(.1+i*.05,.66,0,.055,.23+i*.057,.11-i*.012,i===5?EDGE:main);
        box(-.18,.7,0,.18,.09,.085,accent);
      }
      break;
    case "bow":
      box(0,0,0,.08,.29,.08,LEATHER);
      for(const side of SIDES) for(let i=0;i<=12;i++) {
        const t=i/12, y=side*(.12+.047*i);
        dot(0,y,-.27*t*t,.084-.024*t,i%4?main:accent);
        box(0,side*t*.68,-.27,.021,.06,.021,EDGE);
      }
      break;
    case "gauntlet": case "gemGlove":
      box(0,0,-.085,.29,.27,.32);
      box(0,0,-.22,.34,.31,.09,accent);
      for(let i=0;i<4;i++) {
        const x=(i-1.5)*.076;
        box(x,0,.11,.07,.215,.14);
        dot(x,.11,.105,.055,form==="gemGlove"?["#b955ff","#ff402c","#52ef76","#38a6ff"][i]:accent);
      }
      box(-.16,-.035,.02,.09,.115,.18);
      dot(0,.145,-.07,.085,form==="gemGlove"?"#ffed37":accent);
      if(form==="gemGlove") dot(-.16,.03,.06,.062,"#ff8928");
      break;
    case "nail":
      box(0,.32,0,.057,.78,.057);
      box(0,-.065,0,.17,.05,.17,accent);
      box(0,.745,0,.033,.1,.033,EDGE);
      break;
    case "whip":
      handle(.37);
      for(let i=0;i<34;i++) {
        const t=i/33;
        dot(.29*Math.sin(t*TURN)*t,.19+.55*Math.sin(t*Math.PI),1.2*t,.078-.03*t,i%5?main:accent);
      }
      break;
    case "shuriken":
      for(let arm=0;arm<4;arm++) {
        const a=arm*TURN/4;
        for(let i=0;i<9;i++) {
          const x=.12+i*.046, z=.085-i*.018;
          box(x*Math.cos(a)-z*Math.sin(a),0,z*Math.cos(a)+x*Math.sin(a),.17-.014*i,.055,.17-.014*i,i===8?accent:main);
        }
      }
      for(let i=0;i<16;i++) dot(.11*Math.cos(i*TURN/16),0,.11*Math.sin(i*TURN/16),.048,accent);
      break;
    case "scarf":
      box(0,0,0,.41,.13,.21);
      for(let i=0;i<19;i++) {
        const t=i/18;
        box(.34*Math.sin(7*t),.13*Math.sin(11*t)-.21*t,-.065*i,.17,.07,.09,i%6?main:accent);
      }
      break;
    case "boulder":
      for(let i=-3;i<=3;i++) {
        const size=.94-i*i*.047;
        box(.035*Math.sin(i),i*.13,0,size,.14,size*.78);
        box(0,i*.13,0,size*.76,.14,size,i>=2?accent:main);
      }
      for(let i=0;i<5;i++) dot(.19-i*.04,.28-i*.062,.39+i*.014,.07,STEEL);
      break;
    case "bicycle":
      for(const side of SIDES) {
        for(let i=0;i<34;i++) {
          const a=i*TURN/34;
          dot(0,-.15+.25*Math.cos(a),side*.39+.25*Math.sin(a),.057,INK);
          if(i%4===0) dot(0,-.15+.19*Math.cos(a),side*.39+.19*Math.sin(a),.039,accent);
        }
        for(let i=0;i<9;i++) {
          dot(0,-.15+i*.043,side*(.39-i*.03),.052);
          dot(0,-.15+i*.014,side*(.39-i*.049),.048);
        }
      }
      box(0,.17,0,.06,.06,.54);
      box(0,.1,.32,.055,.58,.06,STEEL);
      box(0,.38,.32,.44,.06,.08,accent);
      box(0,.27,-.17,.19,.08,.23,INK);
      break;
    case "raven": case "butterfly":
      box(0,0,0,.12,.13,.47,INK);
      for(const side of SIDES) for(let i=0;i<8;i++) {
        const x=side*(.09+i*.065);
        if(form==="raven") {
          box(x,.04*i,.015*i,.08,.09,.46-.027*i,i===7?accent:main);
          box(x,.04*i,-.19,.048,.05,.22-.014*i,INK);
        } else {
          const h=.065+.25*Math.sin(i*Math.PI/8);
          box(x,i*.027,.17,.075,h,h*1.05,i===7?INK:main);
          box(x*.74,i*.027,-.15,.065,h*.76,h*.84,accent);
          if(i%2) dot(x,i*.027+h/2,.17,.05,EDGE);
        }
      }
      if(form==="raven") { dot(0,.075,.21,.19); box(0,.04,.34,.09,.07,.14,accent); }
      break;
    case "dog": case "tiger":
      box(0,.02,0,.36,.39,.72);
      box(0,.16,.36,.43,.37,.34);
      box(0,.09,.56,.26,.17,.18,accent);
      box(0,.15,.65,.12,.07,.05,INK);
      for (const side of SIDES) {
        box(side*.15,.39,.34,.1,.16,.1);
        dot(side*.116,.22,.536,.061,accent);
        for(const end of SIDES) {
          box(side*.14,-.17,end*.28,.12,.29,.145);
          box(side*.14,-.29,end*.4,.13,.12,.28,accent);
        }
        if (form==="tiger") for(let i=0;i<5;i++) box(side*.18,.1,.26-i*.13,.032,.19,.052,INK);
      }
      for(let i=0;i<8;i++) dot(.1*Math.sin(i*.5),.08+i*.042,-.37-i*.052,.096,form==="tiger" && i%2?INK:main);
      break;
  }
  return parts;
}
