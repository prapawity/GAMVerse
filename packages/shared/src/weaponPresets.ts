/** Additional first-person weapon appearances; ids are also accepted by the room's equip validator. */
export const WEAPON_PRESETS = [
  { id: "weapon-wado", name: "Wado Ichimonji" }, { id: "weapon-enma", name: "Enma" },
  { id: "weapon-sandai", name: "Sandai Kitetsu" }, { id: "weapon-shusui", name: "Shusui" },
  { id: "weapon-yoru", name: "Yoru" }, { id: "weapon-gryphon", name: "Gryphon" },
  { id: "weapon-kikoku", name: "Kikoku" }, { id: "weapon-murakumogiri", name: "Murakumogiri" },
  { id: "weapon-tanjiro", name: "Tanjiro's Nichirin" }, { id: "weapon-zenitsu", name: "Zenitsu's Nichirin" },
  { id: "weapon-inosuke", name: "Inosuke's Nichirin" }, { id: "weapon-rengoku", name: "Rengoku's Nichirin" },
  { id: "weapon-giyu", name: "Giyu's Nichirin" },
  { id: "weapon-saber-blue", name: "Blue Energy Sword" }, { id: "weapon-saber-red", name: "Red Energy Sword" },
  { id: "weapon-saber-violet", name: "Violet Energy Sword" }, { id: "weapon-bow", name: "Bow" },
  { id: "weapon-staff", name: "Staff" }, { id: "weapon-halberd", name: "Halberd" }, { id: "weapon-club", name: "Club" },
] as const;
export type WeaponPresetId = typeof WEAPON_PRESETS[number]["id"];

export type WeaponAction = "blaster" | "bow" | "blade" | "staff";
/** Server and client agree on range and cadence; the server chooses from the equipped id. */
export function weaponAction(id: string): { kind: WeaponAction; rangeM: number; cooldownMs: number } {
  if (id === "weapon-bow") return { kind: "bow", rangeM: 10, cooldownMs: 700 };
  if (id === "weapon-staff" || id === "weapon-halberd" || id === "weapon-murakumogiri" || id === "weapon-club")
    return { kind: "staff", rangeM: 2.5, cooldownMs: 600 };
  if (WEAPON_PRESETS.some(weapon => weapon.id === id)) return { kind: "blade", rangeM: 2, cooldownMs: 450 };
  return { kind: "blaster", rangeM: 10, cooldownMs: 220 };
}
