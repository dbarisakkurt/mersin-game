/** Shape of villages.json: the hills, houses and beach of the two places outside the city. */
import type { FoodId } from './types';

export interface HillsData {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Metres over which the hills rise from each edge; 0 where they go on out of sight. */
  fade: { west: number; east: number; north: number; south: number };
  height: number;
  /** Level ground on each side of the roads, and metres until the full height is reached. */
  flat: number;
  ramp: number;
  cover: 'forest' | 'maquis';
  trees: number;
  /** Table mountain with sheer sides. */
  mesa?: { x: number; z: number; radiusX: number; radiusZ: number; rotDeg: number; height: number };
}

export type VillageGoods = 'bakery' | 'honey' | 'butcher' | 'cafe' | 'grocery' | 'hardware' | 'textile' | 'beach' | 'fish' | 'gifts' | 'beachMarket';

/** A hotel, shop or restaurant with a name, at the free spot of its road closest to (x, z). */
export interface NamedHouseData {
  kind: 'hotel' | 'shop' | 'restaurant';
  name: string;
  sub: string;
  road: string;
  x: number;
  z: number;
  wall: string;
  accent: string;
  /** For hotels. */
  floors?: number;
  /** For shops: what is laid out in front. */
  goods?: VillageGoods;
}

export interface VillageData {
  id: string;
  style: 'seaside' | 'mountain';
  roads: string[];
  /** Rows of houses behind one another. */
  rows: number;
  named: NamedHouseData[];
  /** Trees in the gardens between the houses, besides those on the hills. */
  gardenTrees?: number;
  quoteSigns?: QuoteSignData[];
}

/** A saying on a board on two posts; `rotDeg` turns its front from south towards east. */
export interface QuoteSignData extends Spot {
  rotDeg: number;
  lines: string[];
  by: string;
}

interface Spot {
  x: number;
  z: number;
}

export interface BeachData {
  /** Points close to both ends on the shore, and metres of sand from the water inland. */
  from: Spot;
  to: Spot;
  depth: number;
  umbrellaColors: string[];
  /** Snack bars; `sub` is what they sell, if not the usual, and `sells` what of it the player can buy. */
  bars: Array<Spot & { name: string; sub?: string; sells?: FoodId[] }>;
  towers: Spot[];
  rowBoats: Array<Spot & { name: string; color: string }>;
  /** Trips to the castle: the icon on the beach, and local [x, z] at the castle of the icon and of the place where one gets off. */
  boat: { beach: Spot; island: number[]; landing: number[] };
}

export interface VillagesData {
  hills: HillsData[];
  villages: VillageData[];
  beach: BeachData;
}
