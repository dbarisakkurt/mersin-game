/** The fields of the Çukurova plain on both sides of the airport road, from farmland.json. No Three.js here. */
import { farmland } from '../data/city';
import type { FarmSide, FieldData } from '../data/city/types';
import type { Plot } from './plots';
import { roadById } from './roadNetwork';

export const FARM_ROAD = roadById(farmland.road);

/** The road runs east, so the south is on its right. */
export const farmSide = (side: FarmSide): 1 | -1 => (side === 'south' ? 1 : -1);

/** Position beside the farm road; `rotY` faces the road. */
export function farmSpot(side: FarmSide, s: number, offset: number): { x: number; z: number; rotY: number } {
  const sign = farmSide(side);
  const { x, z, dx, dz } = FARM_ROAD.path.beside(s, sign * offset);
  return { x, z, rotY: Math.atan2(sign * dz, -sign * dx) };
}

/** A field as straight pieces, since it follows the bends of the road. */
export function fieldPlots({ side, from, to, near, depth }: FieldData, piece = 40): Plot[] {
  const count = Math.max(1, Math.round((to - from) / piece));
  return Array.from({ length: count }, (_, i) => {
    const spot = farmSpot(side, from + ((to - from) * (i + 0.5)) / count, near + depth / 2);
    return { ...spot, width: (to - from) / count, depth };
  });
}
