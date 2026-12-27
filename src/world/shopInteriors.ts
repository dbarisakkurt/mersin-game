/** Which shops one can look into, and the measures that the room and the people in it share. No Three.js here. */
import type { ShopBuildingSpec, ShopInterior } from '../data/city/types';

/** The floor lies on the plinth of the house. */
export const SHOP_FLOOR = 0.44;
export const SHOP_DEPTH = 3.6;
/** Lower and upper edge of the shop window. */
export const WINDOW = { bottom: 0.44, top: 2.85 } as const;
/** Middle of the counter: metres along the front, and behind the window. */
export const SHOP_COUNTER = { x: -1.2, behind: 1.5, length: 2.6 } as const;
/** Where the shopkeeper stands, facing the street. */
export const SHOPKEEPER = { x: SHOP_COUNTER.x, behind: 2.15 } as const;

export const shopWindowWidth = ({ width }: Pick<ShopBuildingSpec, 'width'>): number => Math.max(4, width - 2.6);

const BY_DISPLAY: Record<NonNullable<ShopBuildingSpec['display']>, ShopInterior> = {
  cezerye: 'sweets', candy: 'sweets', bread: 'bakery', clothes: 'clothes', gym: 'gym', realEstate: 'office',
  tantuni: 'restaurant', doner: 'restaurant', hamburger: 'restaurant',
  paint: 'grocery', stationery: 'grocery', flowers: 'grocery', nuts: 'sweets', cakes: 'sweets', iceCream: 'sweets', parcels: 'office', tickets: 'office',
  wedding: 'wedding', furniture: 'furniture', lighting: 'lighting',
};

/** Null for banks and coffee houses, which have fronts of their own, and for the entrances of flats. */
export function interiorOf({ interior, bank, coffeeHouse, isPharmacy, brand, display, hasCafeTables, terrace, pub }: ShopBuildingSpec): ShopInterior | null {
  if (bank || coffeeHouse) return null;
  if (interior) return interior;
  if (pub) return 'pub';
  if (isPharmacy) return 'pharmacy';
  if (display) return BY_DISPLAY[display];
  if (brand) return brand === 'soke' ? 'grocery' : 'appliances';
  return hasCafeTables || terrace ? 'restaurant' : null;
}
