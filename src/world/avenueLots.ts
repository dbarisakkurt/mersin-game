/**
 * The plots along the avenues in `avenues.json`, where the houses stand apart
 * instead of side by side. No Three.js here; `build/avenueLots.ts` lays out
 * the gardens.
 */
import { avenues } from '../data/city';
import type { AvenueLotKind } from '../data/city/types';
import { toWorld, type Plot } from './plots';
import { plotIsFree, roadById, streetPlot } from './roadNetwork';

/** Its front, towards +Z, is at the pavement. */
export interface AvenueLot extends Plot {
  road: string;
  kind: AvenueLotKind;
  /** From the pavement to the middle of its front; more where the street bends. */
  edge: number;
  /** On which everything on it depends that differs from plot to plot. */
  seed: number;
}
interface HouseSize {
  width: number;
  depth: number;
}
export interface LotHouse extends Plot {
  variant: number;
}

/** From the pavement to the back; less where another street is in the way. */
const DEPTH = { most: 50, least: 30, step: 2 } as const;
const EDGE = { least: 0.8, most: 4, step: 0.4 } as const;
/** Numbers from `BLOCK_VARIANTS`: 10 to 12 floors, 3 floors with shops, and 4 floors. */
const VARIANTS: Readonly<Record<AvenueLotKind, readonly number[]>> = {
  tower: [7, 21, 11, 31, 1, 17, 27], shops: [10, 0, 20, 30], houses: [3, 13, 33, 23], empty: [], grove: [],
};
/** Width of ground for each house. */
const SHARE: Readonly<Record<AvenueLotKind, number>> = { tower: 27, shops: 24, houses: 24, empty: Infinity, grove: Infinity };
/** Free ground behind a tower, and in front of a small house. */
const BEHIND_TOWER = 4;
const FRONT_GARDEN = 7;

function placeLot(road: string, side: 1 | -1, from: number, to: number): Plot & { edge: number } {
  for (let edge: number = EDGE.least; edge <= EDGE.most; edge += EDGE.step) {
    for (let depth: number = DEPTH.most; depth >= DEPTH.least; depth -= DEPTH.step) {
      const plot = streetPlot(roadById(road), (from + to) / 2, side, to - from, depth, edge);
      if (plotIsFree(plot, { gap: 0.3 })) return { ...plot, edge };
    }
  }
  throw new Error(`No room for the plot from ${from} to ${to} m along ${road}.`);
}

export const AVENUE_LOTS: readonly AvenueLot[] = avenues
  .flatMap(({ road, left, right }) => ([[left, -1], [right, 1]] as const).flatMap(([lots, side]) =>
    lots.map(({ kind, from, to }) => ({ ...placeLot(road, side, from, to), road, kind }))))
  .map((lot, seed) => ({ ...lot, seed }));

/** The houses on a plot, chosen from `variants` so that they fit. */
export function housesOnLot(lot: AvenueLot, variants: readonly HouseSize[]): LotHouse[] {
  const { kind, width, depth, seed } = lot;
  const count = Math.floor(width / SHARE[kind]) || (kind === 'shops' ? 1 : 0);
  const share = width / Math.max(1, count);
  const choice = VARIANTS[kind].filter((variant) => variants[variant].width <= share - 1);
  return Array.from({ length: count }, (_, i) => {
    const variant = choice[(seed + i * (kind === 'tower' ? 0 : 1)) % choice.length];
    const house = variants[variant];
    const x = (i + 0.5) * share - width / 2;
    const z = {
      tower: BEHIND_TOWER + house.depth / 2 - depth / 2,
      shops: depth / 2 - house.depth / 2,
      houses: depth / 2 - house.depth / 2 - FRONT_GARDEN - ((seed + i) % 2) * 5,
      empty: 0, grove: 0,
    }[kind];
    // A tower on its own looks south rather than exactly at the street
    const turn = kind === 'tower' && count === 1 ? ((seed % 3) - 1) * 0.16 : 0;
    return { ...toWorld(lot, x, z), width: house.width, depth: house.depth, rotY: lot.rotY + turn, variant };
  });
}
