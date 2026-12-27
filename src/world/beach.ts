/** Places on the beach of Kızkalesi. No Three.js here. */
import type { Position } from './layout';
import { COAST } from './roadNetwork';

/** Snack bars stand this many metres from the water. */
const BAR_INLAND = 29;

/** On the sand, `inland` metres from the water; +Z points out to sea. */
export function onBeach(s: number, inland: number): Position {
  const { x, z, dx, dz } = COAST.beside(s, -inland);
  return { x, z, rotY: Math.atan2(-dz, dx) };
}

export const barPlace = ({ x, z }: { x: number; z: number }): Position => onBeach(COAST.project(x, z).s, BAR_INLAND);
