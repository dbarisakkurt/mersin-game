/** The pubs on the coastal road. */
import { describe, expect, it } from 'vitest';
import { CITY_SHOPS } from '../../src/world/cityBlocks';
import { toWorld } from '../../src/world/plots';
import { PUB_BARRELS, PUB_DOOR, pubBarrels } from '../../src/world/pubs';
import { onRoad, roadById } from '../../src/world/roadNetwork';
import { interiorOf } from '../../src/world/shopInteriors';

const pubs = CITY_SHOPS.filter(({ spec }) => spec.pub);

describe('Pubs', () => {
  it('are a few on the ground floor of apartment houses along the coastal road', () => {
    expect(pubs.length).toBeGreaterThanOrEqual(3);
    expect(new Set(pubs.map(({ spec }) => spec.shopName)).size).toBe(pubs.length);
    for (const { spec } of pubs) {
      expect(spec.near?.road).toBe('menderes');
      expect(spec.floors).toBeGreaterThanOrEqual(5);
      expect(interiorOf(spec)).toBe('pub');
    }
  });

  it('face the road, with their barrels on the pavement', () => {
    const { path } = roadById('menderes');
    for (const pub of pubs) {
      const { width, depth } = pub.spec;
      const front = toWorld(pub, 0, depth / 2);
      expect(path.project(front.x, front.z).distance).toBeLessThan(path.project(pub.x, pub.z).distance);
      for (const x of pubBarrels(width)) {
        const barrel = toWorld(pub, x, depth / 2 + PUB_BARRELS.from);
        expect(onRoad(barrel.x, barrel.z), pub.spec.shopName).toBe(false);
      }
    }
  });

  it('keep the door free', () => {
    const barrels = pubBarrels(23);
    expect(barrels.length).toBeGreaterThan(3);
    for (const x of barrels) expect(Math.abs(x - PUB_DOOR.x)).toBeGreaterThan(PUB_DOOR.width / 2 + 0.5);
  });
});
