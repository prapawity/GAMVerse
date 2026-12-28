import { drawTownOffices, townOfficeWidthM, TOWN_OFFICE_DEPTH_M } from "../../town/townOffices.js";
import type { TeamHouseOrder } from "./drawHouse.js";
import { MapPen } from "../mapPen.js";
import { RoomPen } from "../roomPen.js";
import type { SeededPick } from "../seededPick.js";
import type { FrontDoor } from "../outdoors/wayside.js";
import { PAVING } from "../outdoors/groundWork.js";
import { drawTeamReception } from "../teamReception.js";
const FRONT_GARDEN_DEPTH_M = 2.6, FRONT_DOOR_WIDTH_M = 2;
/** Enclosed personal rooms plus a workspace and meeting bay, with a garden facing the village lane. */
export const residentialHouseSize = (people: number) => ({
    width: townOfficeWidthM(people),
    depth: TOWN_OFFICE_DEPTH_M + FRONT_GARDEN_DEPTH_M,
});
export function drawResidentialHouse(map: MapPen, pick: SeededPick, order: TeamHouseOrder & {
    language?: "th" | "en";
}, laneEdge: number): FrontDoor {
    const { id, name, people, design, round, lot } = order, team = Number(id.slice(5));
    const look = round % design.looks.length, style = design.looks[look]!, house = { people, look, style };
    const size = residentialHouseSize(people), area = { x: lot.area.x, z: lot.area.z - lot.area.depth / 2 + TOWN_OFFICE_DEPTH_M / 2, width: size.width, depth: TOWN_OFFICE_DEPTH_M };
    const firstWall = map.walls.length, firstFloor = map.floors.length, firstZone = map.zones.length, firstDoor = map.doors.length, firstProp = map.props.length;
    drawTownOffices(map, pick, area, team, people, name, "en");
    const remap = (key: string) => key.replace(new RegExp('^town-team-' + team + '-meeting$'), id + '-table').replace('town-team-' + team, id);
    for (const wall of map.walls.slice(firstWall)) {
        wall.id = remap(wall.id);
        const outer = /outer|end/.test(wall.id), [finish, color] = outer ? style.shell.outside : style.shell.wall;
        wall.finish = finish;
        wall.color = color;
        wall.height = style.shell.height ?? 2.6;
    }
    for (const door of map.doors.slice(firstDoor)) {
        door.id = remap(door.id);
        door.wallId = remap(door.wallId);
    }
    for (const floor of map.floors.slice(firstFloor)) {
        floor.id = remap(floor.id);
        if (floor.id === id + '-floor')
            floor.id = id + '-' + (order.floorName ?? 'desks-floor');
        if (floor.id === id + '-meeting-floor')
            floor.id = id + '-table-floor';
        if (!floor.id.includes('meeting')) {
            floor.look = style.shell.floor[0];
            floor.color = style.shell.floor[1];
        }
    }
    for (const zone of map.zones.slice(firstZone)) {
        zone.id = remap(zone.id);
        zone.color = style.colour;
        if (zone.id === id + "-table")
            zone.name = name;
        if (zone.id === id + "-lounge")
            zone.name = (name + (order.language === "th" ? " ทำงานร่วมกัน" : " workspace")).slice(0, 32);
    }
    // Each original house design keeps its personal furniture, portraits and colour choices.
    const rooms = map.zones.slice(firstZone).filter(zone => zone.kind === 'private');
    map.props.splice(firstProp, map.props.length - firstProp, ...map.props.slice(firstProp).filter(prop => !rooms.some(zone => Math.abs(prop.x - zone.x) < 2.5 && Math.abs(prop.z - zone.z) < 2.5)));
    rooms.forEach((zone, index) => {
        const north = zone.z < area.z;
        const furnitureArea = { ...zone, x: zone.x + 0.1, z: zone.z + (north ? -0.45 : 0.45), width: 3.6, depth: 3.6 };
        design.place(new RoomPen(map, zone.id, furnitureArea, pick), { index, person: index + round * 2, side: north ? 'north' : 'south', island: null, passage: false }, house);
    });
    const workspace = map.zones.slice(firstZone).find(zone => zone.id === id + "-lounge")!;
    map.props.splice(firstProp, map.props.length - firstProp, ...map.props.slice(firstProp).filter(prop => !(Math.abs(prop.x - workspace.x) < workspace.width / 2 && Math.abs(prop.z - workspace.z) < workspace.depth / 2)));
    const work = new RoomPen(map, id + "-work", workspace, pick);
    drawTeamReception(work, true);
    const bayX = workspace.x, south = area.z + TOWN_OFFICE_DEPTH_M / 2;
    map.door(id + '-door-front', id + '-wall-outer-1', bayX - area.x, FRONT_DOOR_WIDTH_M, 'door');
    const from = south, to = laneEdge;
    map.floor(id + '-front-entry', { x: bayX, z: (from + to) / 2, width: FRONT_DOOR_WIDTH_M, depth: Math.max(.25, to - from) }, PAVING);
    const front = new RoomPen(map, id + '-front', { x: area.x, z: south + FRONT_GARDEN_DEPTH_M / 2, width: size.width, depth: FRONT_GARDEN_DEPTH_M }, pick);
    const doorX = bayX - area.x + size.width / 2;
    design.front(front, { west: [0, Math.max(0, doorX - 1.5)], east: doorX + 1.5 < size.width ? [doorX + 1.5, size.width] : null }, house);
    const entrance = new RoomPen(map, id + '-entrance', { x: bayX, z: (south + to) / 2, width: 2.5, depth: Math.max(.5, to - south) }, pick);
    design.entrance(entrance, { doorZ: 0 }, house);
    map.props.forEach((prop, index) => { prop.id = `v${index + 1}`; });
    return { x: bayX, laneZ: lot.laneZ, lot: lot.area, team: true };
}
