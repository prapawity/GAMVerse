import type { RoomLayout } from "@gammyverse/shared";

const rules = [
  ["tree", /^(gv-)?(tree(?!-stump)|pine-tree|oak-tree|palm-tree|birch-tree|bamboo|bush)(-|$)/],
  ["flower", /flower-bed|flowers|flowerpot|^gv-(garden-flower|flower-|tulip|sunflower|rose-bush)/],
  ["grass", /grass|fern|shrub|hedge|reeds/],
  ["fountain", /fountain|waterfall/],
  ["water", /pond|swimming-pool|water-lily/],
  ["mill", /windmill|wind-turbine|watermill/],
  ["coffee", /coffee(?!-table)|tea-pot|teapot|tea-cup|drink-tea|mug|espresso|kettle/],
  ["food", /soup|noodle|ramen|hot-pot|pizza-oven|street-food|hot-dog|grill|stove/],
  ["fire", /campfire|fireplace|fire-pit|candle|torch|bonfire/],
  ["fan", /(^|-)fan(-|$)/],
  ["ac", /air-condition|aircon|ac-unit/],
  ["screen", /monitor|computer|laptop|television|(^|-)tv(-|$)|arcade|digital-sign/],
  ["traffic", /traffic-light|stoplight/],
  ["light", /lamp|lantern|street-light|neon/],
  ["flag", /flag|windsock|banner/],
] as const;
export type Site = { x:number; z:number; y:number; width:number; depth:number; rotation:number; seed:number;
  kind: typeof rules[number][0] | "road"; asset:string };
const CELL_M = 12, STRIP_M = 18, CACHE_STEP_M = 2;
const kinds = new Map<string, Site["kind"] | undefined>();
export function siteKind(asset: string) {
  if (!kinds.has(asset)) kinds.set(asset, rules.find(([,match])=>match.test(asset.toLowerCase()))?.[0]);
  return kinds.get(asset);
}
function phase(id:string) {
  let hash = 2166136261;
  for (let i=0;i<id.length;i++) hash = Math.imul(hash^id.charCodeAt(i),16777619);
  return (hash>>>0)/4294967296;
}

/** Rebuild on layout changes only. Subdivide long channels and streets so their visible
 * ends remain active even when their centre is far outside the current view. */
export class AmbientSites {
  private cells = new Map<string,Site[]>();
  private props?: RoomLayout["props"];
  private floors?: RoomLayout["floors"];
  private roads?: RoomLayout["roadways"];
  private key = "";
  private nearby:Site[] = [];
  private add(site:Site) {
    const key = Math.floor(site.x/CELL_M)+":"+Math.floor(site.z/CELL_M);
    const list = this.cells.get(key);
    if (list) list.push(site); else this.cells.set(key,[site]);
  }
  private index(layout?:RoomLayout) {
    this.cells.clear();
    this.props = layout?.props;
    this.floors = layout?.floors;
    this.roads = layout?.roadways;
    this.key = "";
    for(const p of this.props ?? []) {
      const kind = siteKind(p.asset);
      if (kind) this.add({x:p.x,z:p.z,y:p.elevation??0,width:p.width,depth:p.depth,rotation:p.rotation,asset:p.asset,seed:phase(p.id),kind});
    }
    const region = (p:{id:string;x:number;z:number;width:number;depth:number},kind:"water"|"road")=>{
      const nx=Math.ceil(p.width/STRIP_M), nz=Math.ceil(p.depth/STRIP_M);
      const width=p.width/nx,depth=p.depth/nz;
      for(let i=0;i<nx;i++) for(let j=0;j<nz;j++) this.add({
        x:p.x+(i+0.5-nx/2)*width,z:p.z+(j+0.5-nz/2)*depth,width,depth,y:0,rotation:0,
        kind,asset:kind,seed:phase(p.id+"-"+i+"-"+j),
      });
    };
    for(const floor of this.floors??[]) {
      if(floor.look==="water") region(floor,"water");
      else if(!this.roads?.length && floor.look==="concrete" && floor.color==="#48555c" && Math.max(floor.width,floor.depth)>=8) region(floor,"road");
    }
    for(const road of this.roads??[]) region(road,"road");
  }
  visible(layout:RoomLayout | null | undefined,x:number,z:number,radius:number,limit:number):readonly Site[] {
    if (layout?.props!==this.props || layout?.floors!==this.floors || layout?.roadways!==this.roads) this.index(layout??undefined);
    const r = Math.min(64,Math.ceil(radius));
    const key = [Math.floor(x/CACHE_STEP_M),Math.floor(z/CACHE_STEP_M),r,limit].join(":");
    if (key===this.key) return this.nearby;
    this.key=key;
    const result:Site[]=[];
    const distance = (p:Site)=>(x-p.x)**2+(z-p.z)**2;
    for(let i=Math.floor((x-r)/CELL_M);i<=Math.floor((x+r)/CELL_M);i++) {
      for(let j=Math.floor((z-r)/CELL_M);j<=Math.floor((z+r)/CELL_M);j++) {
        const items = this.cells.get(i+":"+j);
        if(items) for(const p of items) if(distance(p)<=r*r) result.push(p);
      }
    }
    result.sort((a,b)=>distance(a)-distance(b));
    return this.nearby=result.slice(0,limit);
  }
}
