/** The shops around the junction of GMK Bulvarı, 16. Cadde and 1314. Sokak, and Ferhat Büfe by the footbridge. */
import { describe, expect, it } from 'vitest';
import { sites } from '../../src/data/city';
import { CITY_SHOPS, cornerFront, type CityShop } from '../../src/world/cityBlocks';
import { landmarkPosition } from '../../src/world/layout';
import { OVERPASSES } from '../../src/world/overpass';
import { toWorld } from '../../src/world/plots';
import { onRoad, roadById } from '../../src/world/roadNetwork';

const shop = (name: string): CityShop => {
  const found = CITY_SHOPS.find(({ spec }) => spec.shopName === name);
  if (!found) throw new Error(`no ${name}`);
  return found;
};

describe('corner shops', () => {
  it.each([['CİĞERCİ BAHA', '1314-sokak'], ['SUPHİ DÖNER', 'gmk']])('%s goes on around the corner to %s', (name, street) => {
    const main = shop(name);
    const other = cornerFront(main);
    if (!other) return expect.fail('no second front');
    expect([other.width, other.depth]).toEqual([main.depth, main.width]);
    const road = roadById(street);
    const { distance } = road.path.project(other.x, other.z);
    // Walking out of the second front leads to the pavement of that street, with room for the tables
    const wall = toWorld(other, 0, other.depth / 2);
    const tables = toWorld(other, 0, other.depth / 2 + 3);
    expect(road.path.project(wall.x, wall.z).distance).toBeLessThan(distance);
    expect(road.path.project(wall.x, wall.z).distance - road.width / 2).toBeLessThan(10);
    expect(onRoad(tables.x, tables.z, 0.5)).toBe(false);
  });

  it('has only one front elsewhere', () => {
    expect(CITY_SHOPS.filter((candidate) => cornerFront(candidate)).length).toBe(2);
  });
});

describe('16. Cadde', () => {
  it('has Tutku Kafe, Rüstem Spor Salonu and Serhat Emlak in a row after Suphi Döner', () => {
    const { path } = roadById('cadde-16');
    const row = ['SUPHİ DÖNER', 'TUTKU KAFE', 'RÜSTEM SPOR SALONU', 'SERHAT EMLAK'].map((name) => path.project(shop(name).x, shop(name).z));
    row.slice(1).forEach((at, i) => {
      expect(Math.sign(at.offset)).toBe(Math.sign(row[i].offset));
      expect(at.s).toBeGreaterThan(row[i].s);
      expect(at.s - row[i].s).toBeLessThan(30);
    });
  });
});

describe('GMK Bulvarı', () => {
  it('has Emek Bankası beside Muğdat Camii', () => {
    // The bank has another branch elsewhere, without a street of its own
    const bank = CITY_SHOPS.find(({ spec }) => spec.near && spec.shopName === 'EMEK BANKASI');
    if (!bank) return expect.fail('no bank');
    const mosque = landmarkPosition('mugdat');
    expect(bank.spec.near?.road).toBe('gmk');
    expect(Math.hypot(bank.x - mosque.x, bank.z - mosque.z)).toBeLessThan(65);
  });

  it('has Starmucks on 20. Cadde, a short walk from Forum Mersin', () => {
    const cafe = shop('STARMUCKS');
    const forum = landmarkPosition('forum');
    expect(cafe.spec.near?.road).toBe('cadde-20');
    expect(Math.hypot(cafe.x - forum.x, cafe.z - forum.z)).toBeLessThan(130);
  });

  it('has Ferhat Büfe near the footbridge', () => {
    const kiosk = sites.find(({ title }) => title === 'FERHAT BÜFE');
    if (!kiosk) return expect.fail('no kiosk');
    expect(kiosk.type).toBe('kiosk');
    expect(Math.min(...OVERPASSES.map(({ x, z }) => Math.hypot(x - kiosk.x, z - kiosk.z)))).toBeLessThan(50);
  });
});
