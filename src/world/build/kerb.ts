/** Regular places along the kerbs of the roads. */
import { props } from '../../data/city';
import { nearCrosswalk } from '../crosswalks';
import { resolvePlacement, type Position } from '../layout';
import { nearOverpass } from '../overpass';
import { MAIN_ROADS, onRoad, type Road } from '../roadNetwork';
import { nearTrafficSign } from '../trafficSigns';
import { BRIDGES } from './roads';

export interface KerbStation extends Position {
  road: Road;
  s: number;
  side: 1 | -1;
}

/** Point beside a road, turned to face the road. */
export function kerbside(road: Road, s: number, side: 1 | -1, gap: number): Position {
  const { x, z, dx, dz } = road.path.beside(s, side * (road.width / 2 + gap));
  return { x, z, rotY: Math.atan2(side * dz, -side * dx) };
}

const MASTS = props.overheadSigns.map(resolvePlacement);

export const onBridge = (road: Road, s: number): boolean => BRIDGES.some((bridge) => bridge.road === road && Math.abs(bridge.s - s) < bridge.length / 2 + 1);

/** Spots every `step` metres, `gap` metres from the kerb, clear of other roads, bridges, footbridges and crossings. */
export function kerbStations(road: Road, side: 1 | -1, start: number, gap: number, step: number): KerbStation[] {
  const stations: KerbStation[] = [];
  for (let s = start; s < road.path.length - 6; s += step) {
    const at = kerbside(road, s, side, gap);
    // Signs stand in line with the bins and containers, and behind the lamps and poles
    if (nearTrafficSign(at.x, at.z, gap > 1 ? 1.7 : 0.9)) continue;
    if (MASTS.some((mast) => Math.hypot(mast.x - at.x, mast.z - at.z) < 1.8)) continue;
    if (!onRoad(at.x, at.z, 1.2, road) && !onRoad(at.x, at.z, 0.3) && !onBridge(road, s) && !nearOverpass(at.x, at.z) && !nearCrosswalk(at.x, at.z)) stations.push({ ...at, road, s, side });
  }
  return stations;
}

/** Litter bins along the main roads, emptied by the garbage truck. */
export const BINS: readonly KerbStation[] = MAIN_ROADS.flatMap((road) => ([1, -1] as const).flatMap((side) => kerbStations(road, side, side > 0 ? 30 : 85, 1.6, 110)));
