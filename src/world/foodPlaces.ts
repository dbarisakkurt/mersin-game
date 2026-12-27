/** Where the player can buy döner, tantuni and şalgam. No Three.js here. */
import { buildings, food, props, sites, villages } from '../data/city';
import type { FoodId } from '../data/city/types';
import { barPlace } from './beach';
import { BLOCK_VARIANTS, CITY_BLOCKS, CITY_SHOPS } from './cityBlocks';
import { resolvePlacement } from './layout';
import { plotContains, toWorld, type Plot } from './plots';

export interface FoodPlace {
  /** Where one has to stand. */
  area: Plot;
  sells: readonly FoodId[];
  /** Who says something after a sale. */
  seller: { x: number; z: number };
}

/** Metres of pavement in front of a shop, with its tables. */
const PAVEMENT = 5;

const inFrontOf = (house: Plot, sells: readonly FoodId[]): FoodPlace => ({
  area: { ...toWorld(house, 0, (house.depth + PAVEMENT) / 2), width: house.width, depth: PAVEMENT, rotY: house.rotY },
  sells,
  seller: toWorld(house, 0, house.depth / 2 + 0.6),
});

/** All around a kiosk or stand of about `size` metres. */
const around = (at: { x: number; z: number; rotY: number }, size: number, sells: readonly FoodId[]): FoodPlace => ({
  area: { x: at.x, z: at.z, rotY: at.rotY, width: size + 5, depth: size + 5 },
  sells,
  seller: toWorld(at, 0.1, 0),
});

export const FOOD_PLACES: readonly FoodPlace[] = [
  ...CITY_SHOPS.flatMap((shop) => (shop.spec.sells ? [inFrontOf(shop, shop.spec.sells)] : [])),
  ...CITY_BLOCKS.flatMap((block) => {
    const { shop } = BLOCK_VARIANTS[block.variant];
    const sells = shop === null ? undefined : food.apartmentShops[buildings.apartmentShops[shop].name];
    return sells ? [inFrontOf(block, sells)] : [];
  }),
  ...props.foodStands.flatMap((stand) => {
    const sells = food.stands[stand.type];
    return sells ? [around(resolvePlacement(stand), 2, sells)] : [];
  }),
  ...sites.flatMap((site) => {
    const sells = food.kiosks[site.type];
    return sells ? [around(resolvePlacement(site), 3, sells)] : [];
  }),
  ...villages.beach.bars.flatMap((bar) => (bar.sells ? [around(barPlace(bar), 3, bar.sells)] : [])),
];

/** The place where someone at (x, z) can buy something; the closest seller where two are side by side. */
export function foodPlaceAt(x: number, z: number): FoodPlace | null {
  let best: { place: FoodPlace; distance: number } | null = null;
  for (const place of FOOD_PLACES) {
    const { area, seller } = place;
    if (Math.abs(area.x - x) > 20 || Math.abs(area.z - z) > 20 || !plotContains(area, x, z)) continue;
    const distance = Math.hypot(seller.x - x, seller.z - z);
    if (distance < (best?.distance ?? Infinity)) best = { place, distance };
  }
  return best && best.place;
}
