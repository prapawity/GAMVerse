import { BoxGeometry, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Vector3, type Camera } from "three";
import type { RoomLayoutZone, RoomLayoutWall } from "@gammyverse/shared";
import { sidesOf, type GroundUnder } from "./surfaces/highestGround";
import { zoneRoofColor, zoneRoofHeightM, zoneOccupantRows, type ZoneOccupant } from "./zoneVisibility";

const ZONE_ROOF_THICKNESS_M = 0.16;
const ZONE_ROOF_LABEL_OFFSET_M = 0.3;
/** Frosted glass over locked rooms: transmission + roughness blurs what is under it. */
const FROSTED_GLASS_ROUGHNESS = 0.6;
const FROSTED_GLASS_THICKNESS_M = 1.2;
const FROSTED_GLASS_TINT = "#efe9ff";

/** Roof geometry stays in the scene; only visibility and changed label text update. */
export class ZoneRoofs {
  readonly root = new Group();
  private readonly projection = new Vector3();
  private readonly entries = new Map<string, { roof: Mesh; frost: Mesh; label: HTMLDivElement; zone: RoomLayoutZone; rowsKey: string }>();
  private readonly frostMaterial = new MeshPhysicalMaterial({ color: FROSTED_GLASS_TINT, transmission: 1, roughness: FROSTED_GLASS_ROUGHNESS, thickness: FROSTED_GLASS_THICKNESS_M, ior: 1.3, metalness: 0 });
  constructor(zones: readonly RoomLayoutZone[], private readonly host: HTMLElement, offset: { x: number; z: number }, walls: readonly RoomLayoutWall[] = [], groundUnder: GroundUnder = () => 0) {
    this.root.name = "Covered zone roofs";
    for (const zone of zones) {
      const roof = new Mesh(new BoxGeometry(zone.width, ZONE_ROOF_THICKNESS_M, zone.depth), new MeshStandardMaterial({ color: zoneRoofColor(zone, walls), roughness: 1 }));
      // It lies on the walls, so a stage in the middle of the room does not lift it.
      roof.position.set(zone.x + offset.x, Math.max(...sidesOf(zone).map(groundUnder)) + zoneRoofHeightM(zone, walls) + ZONE_ROOF_THICKNESS_M / 2, zone.z + offset.z);
      roof.visible = false;
      roof.receiveShadow = true;
      this.root.add(roof);
      const frost = new Mesh(roof.geometry, this.frostMaterial);
      frost.position.copy(roof.position);
      frost.visible = false;
      frost.name = `Frosted ${zone.id}`;
      this.root.add(frost);
      const label = document.createElement("div");
      label.style.cssText = "position:absolute;transform:translate(-50%,-100%);pointer-events:none;text-align:left;background:rgba(255,253,247,0.94);color:#10212c;border-radius:6px;padding:4px 8px;font:600 8px system-ui;display:none";
      host.append(label);
      this.entries.set(zone.id, { roof, frost, label, zone, rowsKey: "" });
    }
  }
  update(covered: readonly RoomLayoutZone[], players: Iterable<ZoneOccupant>, camera: Camera, visible: boolean, frosted: readonly RoomLayoutZone[] = []): void {
    const ids = new Set(covered.map(zone => zone.id));
    const frostedIds = new Set(frosted.map(zone => zone.id));
    for (const [id, entry] of this.entries) {
      entry.roof.visible = ids.has(id);
      entry.frost.visible = !entry.roof.visible && frostedIds.has(id);
    }
    if (!visible) {
      for (const { label } of this.entries.values()) if (label.style.display !== "none") label.style.display = "none";
      return;
    }
    const occupants = [...players];
    // Read host dimensions before updating any labels to avoid repeated synchronous layout per occupied room.
    const hostWidth = this.host.clientWidth;
    const hostHeight = this.host.clientHeight;
    for (const [id, entry] of this.entries) {
      const { roof, label, zone } = entry;
      const rows = roof.visible ? zoneOccupantRows(zone, occupants) : [];
      const rowsKey = JSON.stringify(rows);
      if (entry.rowsKey !== rowsKey) {
        entry.rowsKey = rowsKey;
        label.replaceChildren(...rows.map(({ name, color, statusLabel }) => {
          const row = document.createElement("div");
          row.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:12px;line-height:16px";
          const text = document.createElement("span");
          text.textContent = name;
          const dot = document.createElement("span");
          dot.style.cssText = `width:8px;height:8px;flex:none;border-radius:50%;background:${color}`;
          dot.setAttribute("role", "img");
          dot.setAttribute("aria-label", statusLabel);
          dot.title = statusLabel;
          row.append(text, dot);
          return row;
        }));
      }
      this.projection.set(roof.position.x, roof.position.y + ZONE_ROOF_LABEL_OFFSET_M, roof.position.z).project(camera);
      const inView = rows.length > 0 && this.projection.z >= -1 && this.projection.z <= 1 && Math.abs(this.projection.x) <= 1 && Math.abs(this.projection.y) <= 1;
      label.style.display = inView ? "block" : "none";
      if (inView) {
        label.style.left = `${(this.projection.x + 1) * hostWidth / 2}px`;
        label.style.top = `${(1 - this.projection.y) * hostHeight / 2}px`;
      }
    }
  }
  dispose(): void {
    for (const { roof, label } of this.entries.values()) {
      label.remove();
      roof.geometry.dispose();
      (roof.material as MeshStandardMaterial).dispose();
    }
    this.frostMaterial.dispose();
    this.root.removeFromParent();
    this.entries.clear();
  }
}
