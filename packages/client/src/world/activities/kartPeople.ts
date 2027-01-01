import type {ActivitySnapshot} from '@gammyverse/shared';
/** Drivers are rendered in their race cars rather than twice at their joining position. */
export function kartVisiblePeople<T>(people:ReadonlyMap<string,T>,states:readonly ActivitySnapshot[]):ReadonlyMap<string,T>{
 const drivers=new Set(states.flatMap(state=>Object.keys(state.kart?.racers??{})));
 return drivers.size?new Map([...people].filter(([id])=>!drivers.has(id))):people;
}
