/** Which traffic sign stands where. Signs follow from the crossings and schools; only parking signs are listed in props.json. No Three.js here. */
import { props } from '../data/city';
import type { TrafficSignType } from '../data/city/types';
import { AT_THE_KERB, CROSSWALKS, nearCrosswalk, SCHOOL_ZONES } from './crosswalks';
import { OPEN_GROUNDS, resolvePlacement, type Position } from './layout';
import { nearOverpass } from './overpass';
import { plotContains } from './plots';
import { nearestRoad, onRoad, RIVER, RIVER_WIDTH, roadById, ROUNDABOUTS, type Road } from './roadNetwork';
import { underpassOn } from './underpass';

/** Metres from the kerb; lamps and poles stand closer to it. */
const KERB_GAP = 1.5;
/** From the sign that warns of a school to the crossing in front of it. */
const SCHOOL_WARNING = 32;

export interface TrafficSign extends Position {
  type: TrafficSignType;
}

const signs: TrafficSign[] = props.trafficSigns.map((sign) => ({ ...resolvePlacement(sign), type: sign.type }));

/** On the right-hand pavement, facing the traffic that goes in direction `travel`; further back if there is no room at `s`. */
function put(type: TrafficSignType, road: Road, s: number, travel: 1 | -1): void {
  for (let back = 0; back <= 12; back += 1.5) {
    const at = s - travel * back;
    if (at < 2 || at > road.path.length - 2 || underpassOn(road, at, 2)) continue;
    const { x, z, dx, dz } = road.path.beside(at, travel * (road.width / 2 + KERB_GAP));
    if (onRoad(x, z, 0.5) || nearCrosswalk(x, z, 0.3) || nearOverpass(x, z) || RIVER.project(x, z).distance < RIVER_WIDTH / 2 + 3) continue;
    if (AT_THE_KERB.some((item) => Math.hypot(item.x - x, item.z - z) < 2.2)) continue;
    // Beside a second road, or inside a sharp bend, it would speak to the wrong drivers
    const nearest = nearestRoad(x, z);
    if (nearest?.road !== road || Math.abs(nearest.s - at) > 4) continue;
    if (OPEN_GROUNDS.some((plot) => plotContains(plot, x, z)) || signs.some((other) => Math.hypot(other.x - x, other.z - z) < 1.6)) continue;
    signs.push({ type, x, z, rotY: Math.atan2(-travel * dx, -travel * dz) });
    return;
  }
}

for (const { road, s, kind, towards } of CROSSWALKS) {
  if (kind === 'sideStreet' && towards) put('giveWay', road, s - towards * 2.6, towards);
  else if (kind === 'zebra' || kind === 'school') for (const travel of [1, -1] as const) put('crossing', road, s - travel * 2.6, travel);
}
for (const { road, s } of SCHOOL_ZONES) for (const travel of [1, -1] as const) put('school', road, s - travel * SCHOOL_WARNING, travel);
for (const ring of ROUNDABOUTS) {
  for (const { road: id, dir } of ring.arms) {
    const road = roadById(id);
    put('giveWay', road, road.path.project(ring.x, ring.z).s + dir * (ring.outer + 10.5), dir > 0 ? -1 : 1);
  }
}

export const TRAFFIC_SIGNS: readonly TrafficSign[] = signs;

/** Whether a tree here would hide a sign. */
export const nearTrafficSign = (x: number, z: number, margin = 2.5): boolean => signs.some((sign) => Math.hypot(sign.x - x, sign.z - z) < margin);
