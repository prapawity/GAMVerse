import { environmentSettings } from "../../settings/environmentSettings";

export type Level = 0 | 1 | 2 | 3;
export type AmbientFrame = {
  time: number; level: Level; windX: number; windZ: number; night: number; dusk: number;
  rain: number; fog: number; budget: number; hz: number; enabled: boolean;
};
type Options = ReturnType<typeof environmentSettings.get>;
const LEVEL = { low: 0, medium: 1, high: 2, ultra: 3 } as const;
const PARTICLES = [20, 100, 300, 600] as const, FPS = [4, 8, 12, 18] as const;
const DAY_S = 1800, WEATHER_S = 360, TRANSITION_S = 28, TAU = Math.PI*2;
const WINDOW_MS = 2500, SLOW_MS = 24, FAST_MS = 18, RESUME_MS = 90;
const clamp = (v:number) => Math.max(0, Math.min(1,v));

/** Shared wall-clock phase keeps clients in step without sending animation messages. */
export function atmosphere(seconds: number, options: Options, auto: Level, enabled: boolean, saver: boolean): AmbientFrame {
  const level = saver ? 0 : options.quality === "auto" ? auto : LEVEL[options.quality];
  const sun = Math.cos((seconds % DAY_S) * TAU / DAY_S);
  const cycle = options.lighting === "cycle";
  const night = cycle ? clamp(-sun * 2) : Number(options.lighting === "night");
  const dusk = cycle ? clamp(1-Math.abs(sun)*2.7) : Number(options.lighting === "sunset");
  const slot = Math.floor(seconds/WEATHER_S)%7, into = seconds%WEATHER_S;
  const fade = clamp(Math.min(into,WEATHER_S-into)/TRANSITION_S);
  const rain = options.weather === "auto" ? (slot===2 || slot===6 ? fade : 0) : Number(options.weather==="rain");
  const fog = options.weather === "auto" ? (slot===4 ? fade : 0) : Number(options.weather==="fog");
  const gust = 0.45 + 0.21*Math.sin(seconds*0.63) + 0.11*Math.sin(seconds*1.23) + 0.23*rain;
  const bearing = Math.sin(seconds*0.06)*2;
  return { level, time:seconds%86400, enabled, windX:gust*Math.cos(bearing), windZ:gust*Math.sin(bearing),
    night,dusk,rain,fog,budget:PARTICLES[level],hz:FPS[level] };
}

export class AmbientClock {
  private level: Level = 2;
  private last = -1;
  private total = 0;
  private count = 0;
  private fastWindows = 0;
  private next = 0;
  private saver = false;
  private checkSaverAt = 0;
  private previous?: AmbientFrame;
  private options?: Options;

  sample(nowMs:number, enabled:boolean, saver?:boolean): AmbientFrame {
    const dt = nowMs-this.last, options = environmentSettings.get();
    this.last = nowMs;
    if (!enabled || dt>=RESUME_MS) { this.total=0; this.count=0; this.fastWindows=0; }
    if (enabled && dt>0 && dt<RESUME_MS && options.quality==="auto") {
      this.total += dt;
      this.count++;
      if (this.total >= WINDOW_MS) {
        const average = this.total/this.count;
        this.fastWindows = average < FAST_MS ? this.fastWindows+1 : 0;
        if (average > SLOW_MS && this.level > 0) this.level = (this.level-1) as Level;
        if (this.fastWindows>=3 && this.level<2) { this.level = (this.level+1) as Level; this.fastWindows=0; }
        this.total = this.count = 0;
      }
    }
    if (this.previous && nowMs<this.next && this.previous.enabled===enabled && options===this.options && (saver===undefined || saver===this.saver)) return this.previous;
    this.options = options;
    if (saver===undefined && nowMs>=this.checkSaverAt) {
      this.checkSaverAt=nowMs+1000;
      try { this.saver = globalThis.localStorage?.getItem("gammyverse.powerSaverEnabled")==="true"; } catch { this.saver = false; }
    } else if(saver!==undefined) this.saver=saver;
    const frame = atmosphere(Date.now()/1000,options,this.level,enabled,this.saver);
    this.next = nowMs + 1000/frame.hz;
    return this.previous = frame;
  }
}
