import type { ActivitySnapshot } from "@gammyverse/shared";
import type { PerspectiveCamera, Vector3 } from "three";

const SIDE_FRACTION = 0.275;
const HEIGHT_FRACTION = 0.19;
const EDGE_MARGIN = 0.025;
const REAR_DEAD_ZONE_M = 0.001;

/** Camera space looks down -Z. Behind the eye, preserve the real turn direction. */
export function offscreenDirection(x: number, y: number, z: number, halfFovTan: number, aspect: number) {
  const halfHeight = -z * halfFovTan;
  if (z < 0 && Math.abs(x) <= halfHeight * aspect && Math.abs(y) <= halfHeight) return;
  if (z >= 0 && Math.abs(x) < REAR_DEAD_ZONE_M) return { angle: Math.PI, left: 0.5 - SIDE_FRACTION, top: 0.5 };
  const angle = x || y ? Math.atan2(-y, x) : Math.PI;
  const extent = Math.max(Math.abs(Math.cos(angle)) / (SIDE_FRACTION * aspect), Math.abs(Math.sin(angle)) / HEIGHT_FRACTION);
  return { angle, left: 0.5 + Math.cos(angle) / (extent * aspect), top: 0.5 + Math.sin(angle) / extent };
}

type Target = { targetPosition(id: string): Vector3 | undefined };

export class SportsDirection {
  private readonly icon = document.createElement("div");
  private readonly ball: SVGGElement;
  private readonly shuttle: SVGGElement;
  private readonly tableBall: SVGGElement;
  constructor(host: HTMLElement) {
    this.icon.hidden = true;
    this.icon.setAttribute("aria-hidden", "true");
    this.icon.style.cssText = "position:absolute;pointer-events:none;width:42px;height:42px;z-index:2";
    this.icon.innerHTML = '<svg viewBox="0 0 42 42" stroke="#10223d" stroke-width="2.5" stroke-linejoin="round"><path fill="#ffda50" d="M25 9L40 21 25 33 28 21Z"/><g fill="#ff9244"><circle cx="14" cy="21" r="10"/><path d="M4 21H24M14 11V31M7 14Q15 21 7 28M21 14Q13 21 21 28" fill="none" stroke-width="1.5"/></g><g fill="#fff"><path d="M3 11L17 16V26L3 31ZM3 17L17 20M3 25L17 22"/><path fill="#ffda50" d="M17 16A5 5 0 0 1 17 26Z"/></g><g fill="#fffdef"><circle cx="14" cy="21" r="9"/></g></svg>';
    this.ball = this.icon.querySelectorAll("g")[0];
    this.shuttle = this.icon.querySelectorAll("g")[1];
    this.tableBall = this.icon.querySelectorAll("g")[2];
    host.appendChild(this.icon);
  }
  frame(camera: PerspectiveCamera, states: readonly ActivitySnapshot[], id: string | null, basket: Target, badminton: Target, golf?: Target, football?: Target) {
    const match = id && states.find(s => (s.tennis || s.basketball || s.badminton || s.pingpong || s.golf || s.football) && s.players.some(p => p.sessionId === id));
    const target = match && (match.football ? football : match.golf ? golf : match.tennis || match.badminton || match.pingpong ? badminton : basket)?.targetPosition(match.propId);
    if (!match || !target || match.basketball?.ball.ownerSessionId === id) return this.hide();
    const { x, y, z } = camera.worldToLocal(target.clone());
    const limit = this.icon.hidden ? 1 : 1 - EDGE_MARGIN;
    const direction = offscreenDirection(x, y, z, limit / camera.projectionMatrix.elements[5], camera.aspect);
    if (!direction) return this.hide();
    this.ball.style.display = match.tennis || match.badminton || match.pingpong || match.golf || match.football ? "none" : "";
    this.tableBall.style.display = match.tennis || match.pingpong || match.golf || match.football ? "" : "none";
    this.shuttle.style.display = match.badminton ? "" : "none";
    this.icon.hidden = false;
    this.icon.style.left = direction.left * 100 + "%";
    this.icon.style.top = direction.top * 100 + "%";
    this.icon.style.transform = "translate(-50%,-50%) rotate(" + direction.angle + "rad)";
  }
  private hide() { if (!this.icon.hidden) this.icon.hidden = true; }
  dispose() { this.icon.remove(); }
}
