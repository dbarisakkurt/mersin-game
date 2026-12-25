/** The street sellers and what they call out. No Three.js here. */
import { props, sites } from '../data/city';
import type { Placement, SiteType } from '../data/city/types';
import type { Speaker } from '../entities/pedestrians';
import { CITY_SHOPS } from './cityBlocks';
import { resolvePlacement } from './layout';
import { toWorld } from './plots';

const HEAD = 2;
/** What is sold at the kiosks with a seller of their own. */
const KIOSK_TOPICS: Partial<Record<SiteType, Speaker['topic']>> = {
  salgamKiosk: 'salgam', cardKiosk: 'transitCard', bubbleTeaKiosk: 'bubbleTea', fanShopKiosk: 'fanShop',
};
const at = (placement: Placement, dx: number, dz: number, topic: Speaker['topic']): Speaker => ({ ...toWorld(resolvePlacement(placement), dx, dz), y: HEAD, topic });

export const VENDORS: readonly Speaker[] = [
  ...props.simitCarts.map((cart) => at(cart, 0.95, 0, 'simit')),
  ...props.pamukSekeriCarts.map((cart) => at(cart, 0.95, 0, 'pamukSekeri')),
  ...props.foodStands.map((stand) => at(stand, 0.1, -0.85, stand.type)),
  ...sites.flatMap((site): Speaker[] => {
    const topic = KIOSK_TOPICS[site.type];
    return topic ? [at(site, 0.1, 0.1, topic)] : [];
  }),
  // Those behind the counter of a shop are heard at the window
  ...CITY_SHOPS.flatMap((shop): Speaker[] =>
    shop.spec.display ? [{ ...toWorld(shop, 0, shop.depth / 2 + 0.6), y: HEAD, topic: shop.spec.display }] : []
  ),
];
