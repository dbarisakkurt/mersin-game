/** People who stay where they are: on benches, in tea gardens, at the bus stop, with a fishing rod… */
import { population, props, sites } from '../../data/city';
import type { PhraseTopic } from '../../data/city/types';
import { PROMENADE_BENCHES } from '../../world/build/promenade';
import { cafeTableDistance, CITY_SHOPS, cornerFront, seeded } from '../../world/cityBlocks';
import { resolvePlacement, SITE_PLOTS, type Position } from '../../world/layout';
import { MARKET_FLOOR, marketStalls } from '../../world/marketStalls';
import { GRILL_BENCH, GRILL_OFFSET, GRILL_TABLES } from '../../world/grillGarden';
import { toWorld } from '../../world/plots';
import { STREET_BENCH } from '../../world/pedestrianStreet';
import { PUB_BARRELS, PUB_DOOR, PUB_STOOL, pubBarrels } from '../../world/pubs';
import { VILLAGE_HOUSES } from '../../world/villages';
import type { Speaker } from '../pedestrians';
import type { Figure, Prop } from './crowd';
import { createLook, type Look, type PersonKind } from './look';
import { poseFor, type Activity } from './pose';
import { interiorOf, SHOP_FLOOR, SHOPKEEPER } from '../../world/shopInteriors';

interface Spot {
  x: number;
  y: number;
  z: number;
  yaw: number;
  activity: Activity;
  look: Look;
  prop?: Prop;
  /** Height of the seat. */
  seat?: number;
  topic?: PhraseTopic;
  /** Not drawn from further away than this, if it is less than usual. */
  view?: number;
  seed: number;
}

/** Only people this close to the camera are drawn. */
const VIEW = 130;
/** Behind a shop window, people are hard to make out from further away. */
const INDOOR_VIEW = 45;
const CELL = 60;
/** The camera has to move this far before looking for others. */
const REFRESH = 12;

const spots: Spot[] = [];
/** Pubs have guests of their own, at the end. */
const SHOPS = CITY_SHOPS.filter(({ spec }) => !spec.pub);

/** Someone at a point given relative to `at`; `turn` 0 faces the same way as `at`. */
function add(at: Position, x: number, z: number, turn: number, kind: PersonKind, activity: Activity, more: Partial<Pick<Spot, 'y' | 'seat' | 'prop' | 'topic' | 'view'>> = {}): void {
  const seed = spots.length;
  spots.push({ ...more, y: more.y ?? 0, ...toWorld(at, x, z), yaw: at.rotY + turn, activity, look: createLook(kind, seed * 13 + 5), seed });
}
const adult = (n: number): PersonKind => (['man', 'woman', 'woman', 'man', 'elder'] as const)[Math.floor(seeded(n) * 5)];

PROMENADE_BENCHES.forEach((bench, i) => {
  const taken = seeded(i + 0.2);
  if (taken > 0.6) return;
  add(bench, -0.55, -0.02, 0, adult(i + 0.4), taken < 0.12 ? 'tea' : 'sit', { seat: 0.5, prop: taken < 0.12 ? 'tea' : undefined, topic: 'sea' });
  if (taken < 0.4) add(bench, 0.5, -0.02, 0, adult(i + 0.6), 'sit', { seat: 0.5 });
});

/** Tables and stools as built in `items/teaGarden.ts`. */
props.teaGardens.forEach((garden, g) => {
  const at = resolvePlacement(garden);
  for (let table = 0; table < 6; table++) {
    const seed = g * 31 + table;
    if (seeded(seed + 0.1) > 0.8) continue;
    const plays = table % 3 === 0;
    for (let stool = 0; stool < 4; stool++) {
      // Two people play tavla across the table, the others drink their tea
      if (stool % 2 === 1 && seeded(seed * 5 + stool) > 0.6) continue;
      const angle = (stool / 4) * Math.PI * 2 + Math.PI / 4;
      const [sx, sz] = [Math.cos(angle), Math.sin(angle)];
      const player = plays && stool % 2 === 0;
      add(at, ((table % 3) - 1) * 7 + sx * 1.15, (table < 3 ? 0.4 : 4.7) + sz * 1.15, Math.atan2(-sx, -sz), player ? 'elder' : adult(seed * 7 + stool), player ? 'tavla' : 'tea', {
        seat: 0.5, prop: player ? undefined : 'tea', topic: player ? 'tavla' : 'tea',
      });
    }
  }
});

/** Café tables in front of the branded shops, as built in `build/shops.ts`. */
[...SHOPS, ...SHOPS.flatMap((shop) => cornerFront(shop) ?? [])].forEach((shop, i) => {
  if (!shop.spec.hasCafeTables) return;
  for (const x of [-3.6, 3.6]) {
    for (const side of [-1, 1]) {
      if (seeded(i * 9 + x + side) > 0.75) continue;
      add(shop, x, shop.depth / 2 + cafeTableDistance(shop.spec) + side * 0.62, side > 0 ? Math.PI : 0, adult(i * 3 + side), 'tea', { seat: 0.42, prop: 'tea', topic: 'tea' });
    }
  }
});

props.busStops.forEach((stop, i) => {
  const at = resolvePlacement(stop);
  if (seeded(i + 0.35) < 0.8) add(at, -1.6, -0.5, 0, adult(i + 0.15), 'sit', { seat: 0.68 });
  if (seeded(i + 0.45) < 0.8) add(at, 0.6, -0.5, 0, adult(i + 0.25), 'sit', { seat: 0.68, topic: 'bus' });
  add(at, 2.9, 0.75, 0.3, seeded(i + 0.55) < 0.5 ? 'student' : 'man', 'stand', { y: 0.14 });
});

population.hangouts.forEach((hangout) => {
  const at = resolvePlacement(hangout);
  switch (hangout.activity) {
    case 'fishing':
      for (let i = 0; i < (hangout.people ?? 1); i++) add(at, i * 2.6, 0, 0, i % 3 === 2 ? 'elder' : 'man', 'fishing', { y: hangout.y, prop: 'rod', topic: 'fishing' });
      break;
    case 'photo':
      // One poses in front of the view while the other takes the picture
      add(at, 0, 0, Math.PI, 'woman', 'pose', { topic: 'photo' });
      if ((hangout.people ?? 2) > 2) add(at, 0.75, 0.05, Math.PI, 'man', 'pose');
      add(at, 0.2, -1.9, 0, 'man', 'photo', { prop: 'phone' });
      break;
    case 'jump':
      for (let i = 0; i < (hangout.people ?? 1); i++) add(at, i * 1.9, (i % 2) * 0.7, i * 0.8, 'child', 'jump', { prop: 'rope', topic: 'play' });
      break;
    case 'browse':
      // Customers side by side in front of a shop window
      for (let i = 0; i < (hangout.people ?? 1); i++) add(at, (i - 0.8) * 1.15, (i % 2) * 0.2, (i % 2 ? -1 : 1) * 0.2, adult(spots.length + 0.3), i % 2 ? 'chat' : 'stand', { topic: i === 1 ? 'chat' : undefined });
      break;
    case 'chat': {
      const people = hangout.people ?? 2;
      for (let i = 0; i < people; i++) {
        const angle = (i / people) * Math.PI * 2;
        add(at, Math.sin(angle) * 0.62, Math.cos(angle) * 0.62, angle + Math.PI, adult(spots.length), 'chat', { topic: 'chat' });
      }
      break;
    }
  }
});

/** Somebody behind the counter of every shop one can look into, and now and then a customer. */
SHOPS.forEach((shop, i) => {
  if (!interiorOf(shop.spec)) return;
  const front = shop.depth / 2;
  add(shop, SHOPKEEPER.x, front - SHOPKEEPER.behind, 0, i % 3 === 1 ? 'woman' : 'man', 'stand', { y: SHOP_FLOOR, view: INDOOR_VIEW });
  if (seeded(i + 0.72) >= 0.5) return;
  // A dönerci sells over the counter to the street
  if (shop.spec.display === 'doner') add(shop, SHOPKEEPER.x + 2.3, front + 1.5, Math.PI, adult(i + 0.9), 'stand');
  else add(shop, SHOPKEEPER.x + 2.3, front - 0.95, Math.PI + 0.7, adult(i + 0.9), 'stand', { y: SHOP_FLOOR, view: INDOOR_VIEW });
});

/** Sellers and customers of every Pazar Yeri. Last in the list, as the looks of all others depend on their place in it. */
sites.filter(({ type }) => type === 'streetMarket').forEach(({ id }, m) => {
  const plot = SITE_PLOTS.find((candidate) => candidate.id === id);
  if (!plot) return;
  const y = MARKET_FLOOR;
  // The hall is a metre smaller than its plot on every side
  marketStalls(plot.width - 2, plot.depth - 2).forEach(({ x, z, hasVendor }, i) => {
    const seed = m * 57 + i * 3;
    if (!hasVendor) add(plot, x + 0.4, z - 1.9, 0, i % 4 === 1 ? 'woman' : 'man', 'chat', { y, topic: 'marketSeller' });
    if (seeded(seed + 0.1) < 0.25) return;
    const spot = x - 1.6 + seeded(seed + 0.2) * 1.4;
    add(plot, spot, z + 1.8, Math.PI, adult(seed + 0.3), i % 2 ? 'stand' : 'chat', { y, topic: 'marketCustomer' });
    // Some come in pairs, or bring a child
    const company = seeded(seed + 0.4);
    if (company < 0.5) add(plot, spot + 0.95, z + 1.95, Math.PI - 0.35, company < 0.2 ? 'child' : adult(seed + 0.5), 'stand', { y });
  });
  // Neighbours who met in the aisle
  for (const side of [-1, 1]) add(plot, 4 + side * 0.55, 1, side * -Math.PI / 2, adult(m * 7 + side * 0.3), 'chat', { y, topic: side > 0 ? 'chat' : undefined });
});

/** Guests of the restaurant in Çamlıyayla: some sit at their table while one of them minds the grill. */
VILLAGE_HOUSES.filter(({ named }) => named?.kind === 'restaurant').forEach((house, h) => {
  GRILL_TABLES.forEach(({ x, z }, t) => {
    const seed = h * 41 + t * 5;
    add(house, x + GRILL_OFFSET, z - 0.95, 0, t % 2 ? 'woman' : 'man', 'chat', { y: house.y, topic: 'grill' });
    for (const side of [-1, 1]) for (const dx of [-0.55, 0.55]) {
      if (seeded(seed + side * 0.2 + dx * 0.3) < 0.35) continue;
      add(house, x + dx, z + side * GRILL_BENCH.z, side > 0 ? Math.PI : 0, adult(seed + side + dx), 'sit', { y: house.y, seat: GRILL_BENCH.height, topic: dx > 0 ? 'chat' : undefined });
    }
  });
});

/** Guests on the stools in front of the pubs, glass in hand, and somebody who came out for a chat. */
CITY_SHOPS.filter(({ spec }) => spec.pub).forEach((pub, p) => {
  const front = pub.depth / 2;
  add(pub, SHOPKEEPER.x, front - SHOPKEEPER.behind, 0, p % 2 ? 'woman' : 'man', 'stand', { y: SHOP_FLOOR, view: INDOOR_VIEW });
  pubBarrels(pub.width).forEach((x, i) => {
    const seed = p * 37 + i * 3;
    for (const side of [-1, 1]) {
      if (seeded(seed + side * 0.3) < 0.28) continue;
      const kind = seeded(seed + side * 0.7) < 0.55 ? 'man' : 'woman';
      add(pub, x + side * PUB_STOOL.beside, front + PUB_BARRELS.from, (-side * Math.PI) / 2, kind, 'tea', { seat: PUB_STOOL.height, prop: 'beer', topic: side > 0 ? 'chat' : undefined });
    }
  });
  for (const side of [-1, 1]) add(pub, PUB_DOOR.x + 1.9 + side * 0.45, front + 1.15, (-side * Math.PI) / 2, side > 0 ? 'woman' : 'man', 'chat', { topic: 'chat' });
});

/** Neighbours in the streets without cars: some rest on a bench, others met on the way. */
sites.filter(({ type }) => type === 'pedestrianStreet').forEach(({ x, z, rotDeg }, p) => {
  const at: Position = { x, z, rotY: (rotDeg * Math.PI) / 180 };
  STREET_BENCH.places.forEach((bench, i) => {
    for (const side of i === 0 ? [-0.5, 0.5] : [0.4]) {
      add(at, STREET_BENCH.x, bench + side, -Math.PI / 2, adult(p * 19 + i * 3 + side), 'sit', { seat: STREET_BENCH.height, topic: side > 0 ? 'chat' : undefined });
    }
  });
  for (const side of [-1, 1]) add(at, -1.6 + side * 0.5, -1.5, (-side * Math.PI) / 2, side > 0 ? 'woman' : 'man', 'chat', { topic: side > 0 ? 'chat' : undefined });
});

const cells = new Map<string, Spot[]>();
for (const spot of spots) {
  const key = `${Math.floor(spot.x / CELL)}:${Math.floor(spot.z / CELL)}`;
  cells.set(key, [...(cells.get(key) ?? []), spot]);
}

export const BYSTANDER_SPOTS: readonly Readonly<Spot>[] = spots;

export class Bystanders {
  private at = { x: Infinity, z: Infinity };
  private present: Spot[] = [];

  /** Everybody around the camera, as they are at this moment. */
  public near(camera: { x: number; z: number }, time: number): Figure[] {
    // Written so that the first call, coming from infinity, looks around too
    if (!(Math.hypot(camera.x - this.at.x, camera.z - this.at.z) < REFRESH)) {
      this.at = { x: camera.x, z: camera.z };
      this.present = [];
      const reach = Math.ceil(VIEW / CELL);
      const [cx, cz] = [Math.floor(camera.x / CELL), Math.floor(camera.z / CELL)];
      for (let i = -reach; i <= reach; i++) {
        for (let j = -reach; j <= reach; j++) {
          for (const spot of cells.get(`${cx + i}:${cz + j}`) ?? []) {
            if (Math.hypot(spot.x - camera.x, spot.z - camera.z) < (spot.view ?? VIEW)) this.present.push(spot);
          }
        }
      }
    }
    return this.present.map(({ x, y, z, yaw, activity, look, prop, seat, seed }) => ({
      x, y, z, yaw, look, prop,
      // Seats are given in metres, bodies come in different sizes
      pose: poseFor(activity, 0, time + seed * 3.7, seat === undefined ? undefined : seat / look.scale),
    }));
  }

  public speakers(): Speaker[] {
    return this.present.flatMap(({ x, y, z, topic, look, seat }) => (topic ? [{ x, z, y: y + (seat === undefined ? 2.05 : 1.6) * look.scale, topic }] : []));
  }
}
