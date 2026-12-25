/** Where Müftü Deresi meets the shore. It arrives at a slant, so each bank gets there at its own spot. No Three.js here. */
import { COAST, RIVER, RIVER_WIDTH } from './roadNetwork';

const HALF = RIVER_WIDTH / 2;
/** Everything on the seafront lies within this distance of the water. */
const INLAND = 38;

export interface BankPoint {
  x: number;
  z: number;
  /** Metres along the river and along the coast. */
  river: number;
  coast: number;
}

/** Where a bank is `inland` metres from the shore; `side` 1 is the west bank, and `out` moves away from the water. */
export function bankAt(side: 1 | -1, inland: number, out = 0): BankPoint {
  const spot = (s: number): { x: number; z: number } => RIVER.beside(s, side * (HALF + out));
  // The river closes in on the shore all along its last stretch
  let [low, high] = [RIVER.length - 140, RIVER.length];
  for (let i = 0; i < 30; i++) {
    const middle = (low + high) / 2;
    const { x, z } = spot(middle);
    if (-COAST.project(x, z).offset > inland) low = middle;
    else high = middle;
  }
  const { x, z } = spot(low);
  return { x, z, river: low, coast: COAST.project(x, z).s };
}

const along = ([1, -1] as const).flatMap((side) => [0, INLAND / 2, INLAND].map((inland) => bankAt(side, inland).coast));
/** Stretch of the shore, in metres along the coast, that the river takes up somewhere between the road and the sea. */
export const RIVER_GAP: readonly [from: number, to: number] = [Math.min(...along), Math.max(...along)];

export const nearRiverMouth = (s: number, margin: number): boolean => s > RIVER_GAP[0] - margin && s < RIVER_GAP[1] + margin;

/** Footbridges of the corniche over the river: the promenade, and the running track with the bike path. In metres inland. */
export const FOOTBRIDGES: ReadonlyArray<readonly [from: number, to: number]> = [[0, 8.4], [29.9, 36.4]];
