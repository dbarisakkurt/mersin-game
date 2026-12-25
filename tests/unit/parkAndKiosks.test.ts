/** The children's park opposite the Hilton, the kiosks at Forum Mersin, and the dönerci and hamburgerci of the city. */
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { sites } from '../../src/data/city';
import type { CityContext } from '../../src/world/build/place';
import { CITY_SHOPS } from '../../src/world/cityBlocks';
import { landmarkPosition, LANDMARK_PLOTS, SITE_PLOTS } from '../../src/world/layout';
import { plotDistance, plotToPath, toLocal } from '../../src/world/plots';
import { roadById } from '../../src/world/roadNetwork';
import { VENDORS } from '../../src/world/vendors';

const plotOf = (id: string) => {
  const plot = [...SITE_PLOTS, ...LANDMARK_PLOTS].find((candidate) => candidate.id === id);
  if (!plot) throw new Error(`no plot "${id}"`);
  return plot;
};

describe("the children's park", () => {
  const park = plotOf('childrensPark');

  it('fills the corner of İnönü Bulvarı and Sahil Yolu, across from the Hilton', () => {
    for (const id of ['inonu', 'menderes']) {
      const road = roadById(id);
      expect(plotToPath(park, road.path) - road.width / 2 - road.walk, id).toBeLessThan(6);
    }
    const hotel = plotOf('hotel');
    expect(Math.hypot(park.x - hotel.x, park.z - hotel.z)).toBeLessThan(110);
    // Sahil Yolu runs between the two, and the gate looks towards the hotel
    const road = roadById('menderes').path;
    expect(Math.sign(road.project(park.x, park.z).offset)).toBe(-Math.sign(road.project(hotel.x, hotel.z).offset));
    expect(toLocal(park, hotel.x, hotel.z).z).toBeGreaterThan(park.depth / 2);
  });

  describe('as built', () => {
    beforeAll(() => {
      const context: unknown = new Proxy(() => undefined, {
        get: (_target, key) => (key === Symbol.toPrimitive ? () => 0 : context),
        apply: () => context,
        set: () => true,
      });
      vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => context }) });
    });
    afterAll(() => vi.unstubAllGlobals());

    it('has a playground, and a way in through the gate', async () => {
      const { buildChildrensPark } = await import('../../src/world/build/childrensPark');
      const { createCityMaterials } = await import('../../src/world/build/materials');
      const city: CityContext = { scene: new THREE.Scene(), colliders: [], buildings: [], parks: [], fountains: [] };
      buildChildrensPark(city, park.width - 2, park.depth - 2, 'PARK', createCityMaterials());
      expect(city.scene.getObjectByName('playground-city')).toBeDefined();
      expect(city.parks).toHaveLength(1);
      const inTheWay = city.colliders.filter(({ minX, maxX, minZ, maxZ }) => minX < 1 && maxX > -1 && maxZ > -4 && minZ < park.depth / 2);
      expect(inTheWay).toEqual([]);
      for (const { minX, maxX, minZ, maxZ, label } of city.colliders) {
        expect(Math.max(-minX, maxX), label).toBeLessThan(park.width / 2);
        expect(Math.max(-minZ, maxZ), label).toBeLessThan(park.depth / 2);
      }
    });
  });
});

describe('kiosks at Forum Mersin', () => {
  it.each([['salgamKiosk', 'salgam'], ['cardKiosk', 'transitCard'], ['bubbleTeaKiosk', 'bubbleTea'], ['fanShopKiosk', 'fanShop']])('%s stands in front of it with a seller', (id, topic) => {
    const kiosk = sites.find((site) => site.id === id);
    if (!kiosk) return expect.fail('no kiosk');
    expect(plotDistance(plotOf('forum'), kiosk.x, kiosk.z)).toBeLessThan(5);
    expect(VENDORS.some((vendor) => vendor.topic === topic && Math.hypot(vendor.x - kiosk.x, vendor.z - kiosk.z) < 1)).toBe(true);
  });
});

describe('the 20. Cadde entrance of Forum Mersin', () => {
  it.each(['bubbleTeaKiosk', 'fanShopKiosk'])('has the %s beside it, facing the street', (id) => {
    const kiosk = plotOf(id);
    const local = toLocal(landmarkPosition('forum'), kiosk.x, kiosk.z);
    // The gate stands at x = 47.5, from z = -3 to 11
    expect(local.x).toBeGreaterThan(48);
    expect(local.x).toBeLessThan(65);
    expect(Math.abs(local.z - 4)).toBeLessThan(18);
    const { path } = roadById('cadde-20');
    const street = path.at(path.project(kiosk.x, kiosk.z).s);
    expect(toLocal(kiosk, street.x, street.z).z).toBeGreaterThan(0);
  });

  it('has Burger Queen close by, and no Hamburgerci 33 any more', () => {
    const shop = CITY_SHOPS.find(({ spec }) => spec.shopName === 'BURGER QUEEN');
    if (!shop) return expect.fail('no Burger Queen');
    expect(shop.spec.burgerQueen).toBe(true);
    expect(plotDistance(plotOf('forum'), shop.x, shop.z)).toBeLessThan(40);
    expect(CITY_SHOPS.some(({ spec }) => spec.shopName === 'HAMBURGERCİ 33')).toBe(false);
  });
});

describe('fast food', () => {
  it.each(['doner', 'hamburger'] as const)('has %s shops in several parts of the city', (display) => {
    const shops = CITY_SHOPS.filter(({ spec }) => spec.display === display);
    expect(shops.length).toBeGreaterThan(2);
    expect(new Set(shops.map(({ spec }) => spec.near?.road)).size).toBeGreaterThan(2);
    expect(Math.max(...shops.map(({ x }) => x)) - Math.min(...shops.map(({ x }) => x))).toBeGreaterThan(800);
  });
});
