/**
 * Ordinary buildings along the real streets. OSM has few building outlines
 * here, so plots are laid out side by side along every road, skipping
 * whatever is already there. Always gives the same city. No Three.js here.
 */
import { buildings } from '../data/city';
import type { ShopBuildingSpec } from '../data/city/types';
import { LANDMARK_PLOTS, OPEN_GROUNDS, SITE_PLOTS } from './layout';
import { plotsOverlap, toLocal, type Plot } from './plots';
import { COAST, plotIsFree, roadById, ROADS, type Road } from './roadNetwork';

/** Closed bay between balconies, balconies at the corners, or one wide balcony with glass rails. */
export type BlockStyle = 'bay' | 'corners' | 'glass';
const STYLES: readonly BlockStyle[] = ['bay', 'corners', 'glass'];

/** The apartment houses that repeat through the city. */
export interface BlockVariant {
  width: number;
  depth: number;
  floors: number;
  palette: number;
  /** Colour of the bay and the balcony walls. */
  accent: number;
  style: BlockStyle;
  shop: number | null;
}

const WIDTHS = [19, 23, 27];
export const BLOCK_VARIANTS: readonly BlockVariant[] = Array.from({ length: 36 }, (_, i) => ({
  width: WIDTHS[i % 3],
  depth: 13 + (i % 4),
  floors: 3 + ((i * 7) % 10),
  palette: (i * 5) % buildings.apartmentPalettes.length,
  accent: (i * 7 + Math.floor(i / 6)) % buildings.apartmentAccents.length,
  style: STYLES[(i + Math.floor(i / 3)) % 3],
  shop: i % 2 === 0 ? (i / 2) % buildings.apartmentShops.length : null,
}));

export interface CityBlock extends Plot {
  variant: number;
}
export interface CityShop extends Plot {
  spec: ShopBuildingSpec;
}

/** Balconies of every upper floor, as seen from the street: middle and width in metres. */
export function balconiesOf({ width, style }: BlockVariant): ReadonlyArray<{ x: number; width: number }> {
  switch (style) {
    case 'bay': return [-1, 1].map((side) => ({ x: side * width * 0.29, width: width * 0.28 }));
    case 'corners': return [-1, 0, 1].map((side) => ({ x: side * width * 0.37, width: width * 0.24 }));
    case 'glass': return [{ x: 0, width: width * 0.46 }];
  }
}

/** Some families have closed their balcony with glass, a "cam balkon". */
export function isGlazed(variant: number, floor: number, balcony: number): boolean {
  return seeded(variant * 31 + floor * 7 + balcony * 3 + 0.4) < 0.24;
}

/** Stable pseudo-random number from 0 to 1. */
export function seeded(n: number): number {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/** Buildings already placed, by map cell. */
class PlotIndex {
  private readonly cells = new Map<string, Plot[]>();

  add(plot: Plot): void {
    const reach = Math.hypot(plot.width, plot.depth) / 2;
    for (let cx = Math.floor((plot.x - reach) / 50); cx <= Math.floor((plot.x + reach) / 50); cx++) {
      for (let cz = Math.floor((plot.z - reach) / 50); cz <= Math.floor((plot.z + reach) / 50); cz++) {
        const key = `${cx}:${cz}`;
        this.cells.set(key, [...(this.cells.get(key) ?? []), plot]);
      }
    }
  }

  isFree(plot: Plot, gap: number): boolean {
    const reach = Math.hypot(plot.width, plot.depth) / 2 + gap;
    for (let cx = Math.floor((plot.x - reach) / 50); cx <= Math.floor((plot.x + reach) / 50); cx++) {
      for (let cz = Math.floor((plot.z - reach) / 50); cz <= Math.floor((plot.z + reach) / 50); cz++) {
        if (this.cells.get(`${cx}:${cz}`)?.some((other) => plotsOverlap(plot, other, gap))) return false;
      }
    }
    return true;
  }
}

const SHORE_CLEARANCE = 48;

/** Plot beside a road with its front to the street. `side` 1 is the right-hand side. */
function streetPlot(road: Road, s: number, side: 1 | -1, width: number, depth: number, setback = 0.8): Plot {
  const spot = road.path.beside(s, side * (road.width / 2 + road.walk + setback + depth / 2));
  return { x: spot.x, z: spot.z, width, depth, rotY: Math.atan2(side * spot.dz, -side * spot.dx) };
}

/** The land between the coast road and the sea is park, all the way to the harbour. */
function seawardOfCoastRoad({ x, z }: Plot): boolean {
  return ['menderes', 'inonu'].some((id) => {
    const { distance, offset } = roadById(id).path.project(x, z);
    return offset > 0 && distance < 70 && COAST.project(x, z).distance < 130;
  });
}

function layOut(): { blocks: CityBlock[]; shops: CityShop[] } {
  const index = new PlotIndex();
  for (const plot of [...LANDMARK_PLOTS, ...SITE_PLOTS]) {
    index.add({ ...plot, width: plot.width + 5, depth: plot.depth + 5 });
  }
  for (const plot of OPEN_GROUNDS) index.add(plot);
  const fits = (plot: Plot): boolean => plotIsFree(plot, { gap: 0.5, shore: SHORE_CLEARANCE }) && index.isFree(plot, 1.5);

  // Shops with a street of their own choose first, as close to their spot as they fit
  const local = buildings.shops.flatMap((spec): CityShop[] => {
    if (!spec.near || spec.near.replaceHouse) return [];
    const { x, z } = spec.near;
    const road = roadById(spec.near.road);
    let best: { plot: Plot; distance: number } | null = null;
    for (let s = spec.width / 2; s < road.path.length - spec.width / 2; s += 1) {
      for (const side of [1, -1] as const) {
        const plot = streetPlot(road, s, side, spec.width, spec.depth);
        const distance = Math.hypot(plot.x - x, plot.z - z);
        if ((!best || distance < best.distance) && fits(plot)) best = { plot, distance };
      }
    }
    if (!best) return [];
    index.add(best.plot);
    return [{ ...best.plot, spec }];
  });

  // The other branded shops of buildings.json line GMK Bulvarı through Pozcu.
  const shops: CityShop[] = [];
  const gmk = roadById('gmk');
  const next = { 1: 0, [-1]: 0 };
  const pozcu = gmk.path.project(-560, 160).s;
  buildings.shops.filter(({ near }) => !near).forEach((spec, i) => {
    const side = i % 2 === 0 ? 1 : -1;
    const { width, depth } = spec;
    for (let s = Math.max(next[side], pozcu); s < gmk.path.length; s += 4) {
      const plot = streetPlot(gmk, s + width / 2, side, width, depth);
      if (!fits(plot)) continue;
      shops.push({ ...plot, spec });
      index.add(plot);
      next[side] = s + width + 3;
      break;
    }
  });

  shops.push(...local);

  const blocks: CityBlock[] = [];
  /** `setback` 0 lines the street; a larger one adds houses around a courtyard behind. */
  const lineRoads = (setback: number, pass: number): void => ROADS.forEach((road, roadIndex) => {
    if (road.id === 'havalimani') return;
    for (const side of [1, -1] as const) {
      for (let s = 10, i = 0; s < road.path.length - 12; i++) {
        const seed = pass * 50021 + roadIndex * 977 + i * 2 + (side + 1) / 2;
        const { x, z } = road.path.at(s);
        const oldCentre = Math.hypot(x - 800, z + 430) < 300;
        const [low, high] = oldCentre ? [3, 6] : road.medianWidth > 0 && pass === 0 ? [7, 12] : road.main ? [5, 9] : [3, 7];
        const wantsShop = pass === 0 && (road.main || seeded(seed + 0.3) < 0.25);
        const options = BLOCK_VARIANTS.flatMap(({ floors, shop }, variant) =>
          floors >= low && floors <= high && (shop !== null) === wantsShop ? [variant] : []
        );
        const variant = options[Math.floor(seeded(seed) * options.length)];
        const { width, depth } = BLOCK_VARIANTS[variant];
        const plot = streetPlot(road, s + width / 2, side, width, depth, 0.8 + setback);
        if (!seawardOfCoastRoad(plot) && fits(plot)) {
          blocks.push({ ...plot, variant });
          index.add(plot);
          s += width + 2.5 + seeded(seed + 0.7) * 5;
        } else {
          s += 6;
        }
      }
    }
  });
  lineRoads(0, 0);
  lineRoads(26, 1);

  // Shops on the ground floor of a house that would have stood there anyway
  for (const spec of buildings.shops) {
    if (!spec.near?.replaceHouse) continue;
    const { x, z, road } = spec.near;
    const at = blocks.reduce((best, block, i) => (Math.hypot(block.x - x, block.z - z) < Math.hypot(blocks[best].x - x, blocks[best].z - z) ? i : best), 0);
    const [{ variant: _, ...plot }] = blocks.splice(at, 1);
    if (Math.hypot(plot.x - x, plot.z - z) > 3) throw new Error(`No house for "${spec.shopName}" on ${road} at ${x}, ${z}.`);
    shops.push({ ...plot, spec: { ...spec, width: plot.width, depth: plot.depth } });
  }
  return { blocks, shops };
}

export const { blocks: CITY_BLOCKS, shops: CITY_SHOPS } = layOut();

/** Which end of a corner shop, seen from its own frame, is at the other street: 1 is local +X. */
export function cornerSide({ spec, ...plot }: CityShop): 1 | -1 | null {
  if (!spec.corner) return null;
  const { path } = roadById(spec.corner);
  const closest = path.at(path.project(plot.x, plot.z).s);
  return toLocal(plot, closest.x, closest.z).x > 0 ? 1 : -1;
}

/** The same house as seen from the other street, with that wall as its front. */
export function cornerFront(shop: CityShop): CityShop | null {
  const side = cornerSide(shop);
  return side && { ...shop, rotY: shop.rotY + (side * Math.PI) / 2, width: shop.depth, depth: shop.width };
}

/** Metres from the wall to the middle of the café tables: under the awning where the pavement is narrow and nothing is on display. */
export function cafeTableDistance({ display, near }: ShopBuildingSpec): number {
  return !display && near && roadById(near.road).walk < 5 ? 1.3 : 2.5;
}
