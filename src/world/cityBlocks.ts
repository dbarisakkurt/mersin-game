/**
 * Ordinary buildings along the real streets. OSM has few building outlines
 * here, so plots are laid out side by side along every road, skipping
 * whatever is already there. Always gives the same city. No Three.js here.
 */
import { buildings, sites, streetRows } from '../data/city';
import type { ShopBuildingSpec, SiteType } from '../data/city/types';
import { AVENUE_LOTS, housesOnLot } from './avenueLots';
import { LANDMARK_PLOTS, OPEN_GROUNDS, SITE_PLOTS } from './layout';
import { plotsOverlap, toLocal, toWorld, type Plot } from './plots';
import { COAST, plotIsFree, roadById, ROADS, streetPlot, type Road } from './roadNetwork';

export { streetPlot };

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
  /** Number on which its laundry, posters and water heaters depend. It stays the same when another house makes way for a housing estate. */
  seed: number;
  /** A red tin roof on posts above the terrace, instead of water heaters. */
  canopy?: boolean;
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
export class PlotIndex {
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

/** The land between the coast road and the sea is park, all the way to the harbour. */
function seawardOfCoastRoad({ x, z }: Plot): boolean {
  return ['menderes', 'inonu'].some((id) => {
    const { distance, offset } = roadById(id).path.project(x, z);
    return offset > 0 && distance < 70 && COAST.project(x, z).distance < 130;
  });
}

/** These clear their ground only when every house has its number, so that all other houses keep their look. */
const CLEARS_LAST: ReadonlySet<SiteType> = new Set<SiteType>(['housingEstate', 'publicLibrary', 'yurtkur']);
/** Between such a site and the houses beside it. */
const CLEARED_GAP = 2;

/** From the pavement to the second row of houses along a dense street. */
const SECOND_ROW = 20;
/** Only houses up to this many floors have a tin roof. */
const CANOPY_FLOORS = 5;

/** Houses close together along the streets of `streetRows.json`, wherever there is room. */
function rowHouses(fits: (plot: Plot) => boolean, add: (plot: Plot) => void, firstSeed: number): CityBlock[] {
  const houses: CityBlock[] = [];
  for (const { road: id, sections } of streetRows) {
    const road = roadById(id);
    for (const [setback, side] of [[0, 1], [0, -1], [SECOND_ROW, 1], [SECOND_ROW, -1]] as const) {
      for (let s = 4; s < road.path.length - 10;) {
        const section = sections.find(({ to }) => s < to) ?? sections[sections.length - 1];
        const seed = firstSeed + houses.length;
        const [low, high] = section.floors;
        const wantsShop = setback === 0 && seeded(seed + 0.3) < section.shops;
        const options = BLOCK_VARIANTS.flatMap(({ floors, shop }, variant) => (floors >= low && floors <= high && (shop !== null) === wantsShop ? [variant] : []));
        const first = Math.floor(seeded(seed) * options.length);
        const start = s;
        // A narrower one may fit where the first choice does not
        const house = options.map((_, i) => options[(first + i) % options.length]).flatMap((variant) => {
          const { width, depth } = BLOCK_VARIANTS[variant];
          const plot = streetPlot(road, start + width / 2, side, width, depth, 0.8 + setback);
          return fits(plot) ? [{ ...plot, variant }] : [];
        }).at(0);
        if (!house) {
          s += 2;
          continue;
        }
        const canopy = BLOCK_VARIANTS[house.variant].floors <= CANOPY_FLOORS && seeded(seed + 0.9) < section.canopies;
        houses.push({ ...house, seed, canopy });
        add(house);
        const [least, most] = section.gap;
        s += house.width + least + seeded(seed + 0.7) * (most - least);
      }
    }
  }
  return houses;
}

function layOut(): { blocks: CityBlock[]; shops: CityShop[]; seeds: number } {
  let index = new PlotIndex();
  const [lateRoads, firstRoads] = [true, false].map((late) => ROADS.filter(({ replaceHouses = false }) => replaceHouses === late));
  let among: readonly Road[] = firstRoads;
  const replacing = new Set(sites.flatMap(({ id, replaceHouses }) => (replaceHouses ? [id] : [])));
  for (const plot of [...LANDMARK_PLOTS, ...SITE_PLOTS.filter(({ id }) => !replacing.has(id))]) {
    index.add({ ...plot, width: plot.width + 5, depth: plot.depth + 5 });
  }
  for (const plot of OPEN_GROUNDS) if (!replacing.has(plot.id)) index.add(plot);
  const fits = (plot: Plot): boolean => plotIsFree(plot, { gap: 0.5, shore: SHORE_CLEARANCE, among }) && index.isFree(plot, 1.5);

  // Shops with a street of their own choose first, as close to their spot as they fit
  const local = buildings.shops.flatMap((spec): CityShop[] => {
    if (!spec.near || spec.near.replaceHouse || spec.sharesHouseWith) return [];
    const second = buildings.shops.find(({ sharesHouseWith }) => sharesHouseWith === spec.shopName);
    const width = spec.width + (second?.width ?? 0);
    const { x, z } = spec.near;
    const road = roadById(spec.near.road);
    let best: { plot: Plot; distance: number } | null = null;
    for (let s = width / 2; s < road.path.length - width / 2; s += 1) {
      for (const side of [1, -1] as const) {
        const plot = streetPlot(road, s, side, width, spec.depth);
        const distance = Math.hypot(plot.x - x, plot.z - z);
        if ((!best || distance < best.distance) && fits(plot)) best = { plot, distance };
      }
    }
    if (!best) return [];
    const { plot } = best;
    index.add(plot);
    if (!second) return [{ ...plot, spec }];
    return [spec, second].map((each, i) => {
      const x = ((i === 0 ? -1 : 1) * (width - each.width)) / 2;
      return { ...plot, ...toWorld(plot, x, 0), width: each.width, spec: each };
    });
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

  let blocks: Array<Omit<CityBlock, 'seed'> & { road: string }> = [];
  /** `setback` 0 lines the street; a larger one adds houses around a courtyard behind. */
  const lineRoads = (roads: readonly Road[], setback: number, pass: number): void => roads.forEach((road) => {
    if (road.setting) return;
    const roadIndex = ROADS.indexOf(road);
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
          blocks.push({ ...plot, variant, road: road.id });
          index.add(plot);
          s += width + 2.5 + seeded(seed + 0.7) * 5;
        } else {
          s += 6;
        }
      }
    }
  });
  lineRoads(firstRoads, 0, 0);
  lineRoads(firstRoads, 26, 1);
  const clearing = SITE_PLOTS.filter(({ id }) => sites.some((site) => site.id === id && CLEARS_LAST.has(site.type)));
  for (const site of SITE_PLOTS) {
    if (replacing.has(site.id) && !clearing.includes(site)) blocks = blocks.filter((block) => !plotsOverlap(block, site, 4));
  }

  // Streets laid through the finished city clear their way, then get houses of their own
  if (lateRoads.length > 0) {
    among = ROADS;
    blocks = blocks.filter((block) => plotIsFree(block, { gap: 0.5, among: lateRoads }));
    index = new PlotIndex();
    for (const plot of [...LANDMARK_PLOTS, ...SITE_PLOTS]) index.add({ ...plot, width: plot.width + 5, depth: plot.depth + 5 });
    for (const plot of [...OPEN_GROUNDS, ...shops, ...blocks]) index.add(plot);
    lineRoads(lateRoads, 0, 0);
    lineRoads(lateRoads, 26, 1);
  }

  // Shops on the ground floor of a house that would have stood there anyway
  for (const spec of buildings.shops) {
    if (!spec.near?.replaceHouse) continue;
    const { x, z, road } = spec.near;
    const at = blocks.reduce((best, block, i) => (Math.hypot(block.x - x, block.z - z) < Math.hypot(blocks[best].x - x, blocks[best].z - z) ? i : best), 0);
    const [{ variant: _, road: __, ...plot }] = blocks.splice(at, 1);
    if (Math.hypot(plot.x - x, plot.z - z) > 3) throw new Error(`No house for "${spec.shopName}" on ${road} at ${x}, ${z}.`);
    shops.push({ ...plot, spec: { ...spec, width: plot.width, depth: plot.depth } });
  }
  // In the order of the file, on which the look of the flats and the people depend: a shop added at its end changes no other
  const place = ({ spec }: CityShop): number => buildings.shops.findIndex(({ near }) => near !== undefined && near === spec.near);
  const order = new Map(shops.map((shop) => [shop, place(shop)]));
  shops.sort((a, b) => order.get(a)! - order.get(b)!);
  // Housing estates, the library and Yurtkur come last, when every house has its number
  const numbered = blocks.map(({ road, ...block }, seed) => ({ road, block: { ...block, seed } }));
  const cleared = [...clearing, ...AVENUE_LOTS];
  const avenues = new Set([...AVENUE_LOTS, ...streetRows].map(({ road }) => road));
  const kept = numbered.flatMap(({ road, block }): CityBlock[] => (avenues.has(road) || cleared.some((plot) => plotsOverlap(block, plot, CLEARED_GAP)) ? [] : [block]));
  // The houses on the plots of an avenue have the numbers after those above the shops
  const onLots = AVENUE_LOTS.flatMap((lot) => housesOnLot(lot, BLOCK_VARIANTS)).map((house, i): CityBlock => ({ ...house, seed: numbered.length + shops.length + i }));
  // Then come those along the dense streets, among everything that stands already
  const standing = new PlotIndex();
  for (const plot of [...LANDMARK_PLOTS, ...SITE_PLOTS]) standing.add({ ...plot, width: plot.width + 5, depth: plot.depth + 5 });
  for (const plot of [...OPEN_GROUNDS, ...AVENUE_LOTS, ...shops, ...kept, ...onLots]) standing.add(plot);
  const inRows = rowHouses(
    (plot) => plotIsFree(plot, { gap: 0.5, shore: SHORE_CLEARANCE }) && standing.isFree(plot, 0.25),
    (plot) => standing.add(plot), numbered.length + shops.length + onLots.length
  );
  return { blocks: [...kept, ...onLots, ...inRows], shops, seeds: numbered.length };
}

/** `HOUSE_SEEDS`: how many numbers the houses have used; those above the shops go on from there. */
export const { blocks: CITY_BLOCKS, shops: CITY_SHOPS, seeds: HOUSE_SEEDS } = layOut();

/** The house above a shop, as wide as both shops where two share the ground floor; null for the second one, which has none of its own. */
export function houseOf({ spec, ...plot }: CityShop): Plot | null {
  if (spec.sharesHouseWith) return null;
  const second = CITY_SHOPS.find((other) => other.spec.sharesHouseWith === spec.shopName);
  return second ? { ...plot, ...toWorld(plot, second.width / 2, 0), width: plot.width + second.width } : plot;
}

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
