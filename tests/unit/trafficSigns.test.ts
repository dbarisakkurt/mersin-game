/** Pedestrian crossings and the traffic signs that belong to them. */
import { describe, expect, it } from 'vitest';
import { props, sites } from '../../src/data/city';
import { CITY_SHOPS } from '../../src/world/cityBlocks';
import { CROSSWALKS, nearCrosswalk, SCHOOL_ZONES } from '../../src/world/crosswalks';
import { landmarkPosition } from '../../src/world/layout';
import { nearestRoad, onRoad, roadById } from '../../src/world/roadNetwork';
import { interiorOf } from '../../src/world/shopInteriors';
import { streetParking } from '../../src/world/streetParking';
import { TRAFFIC_SIGNS, type TrafficSign } from '../../src/world/trafficSigns';

/** Direction of travel, along the closest road, that sees the front of a sign, and that has it on its right. */
function readers({ x, z, rotY }: TrafficSign): { facing: number; right: number } {
  const hit = nearestRoad(x, z);
  if (!hit) throw new Error('no road');
  const { dx, dz } = hit.road.path.at(hit.s);
  return { facing: -Math.sign(Math.sin(rotY) * dx + Math.cos(rotY) * dz), right: Math.sign(hit.offset) };
}

describe('pedestrian crossings', () => {
  it('are found along every boulevard, not only at the lights', () => {
    for (const id of ['gmk', 'inonu', 'menderes', 'cadde-34', 'cadde-20']) {
      expect(CROSSWALKS.filter(({ road, kind }) => road.id === id && kind === 'zebra').length, id).toBeGreaterThan(5);
    }
    expect(CROSSWALKS.filter(({ kind }) => kind === 'sideStreet').length).toBeGreaterThan(80);
  });

  it('do not reach onto another road and keep apart', () => {
    for (const { road, s, kind } of CROSSWALKS) {
      if (kind === 'lights') continue;
      for (const side of [-1, 1]) {
        const kerb = road.path.beside(s, side * (road.width / 2 + 0.5));
        expect(onRoad(kerb.x, kerb.z, 0, road), `${road.id} at ${s}`).toBe(false);
      }
      const others = CROSSWALKS.filter((other) => other.road === road && other.s !== s);
      expect(Math.min(...others.map((other) => Math.abs(other.s - s))), `${road.id} at ${s}`).toBeGreaterThan(10);
    }
  });

  it('are kept free of parked cars', () => {
    expect(streetParking().filter(({ x, z }) => nearCrosswalk(x, z, 2))).toEqual([]);
  });
});

describe('traffic signs', () => {
  it('stand beside the road, clear of the crossings', () => {
    for (const { type, x, z } of TRAFFIC_SIGNS) expect(onRoad(x, z), `${type} at ${x}, ${z}`).toBe(false);
    expect(TRAFFIC_SIGNS.filter(({ x, z }) => nearCrosswalk(x, z, 0))).toEqual([]);
  });

  it('face the traffic that has them on its right', () => {
    const wrong = TRAFFIC_SIGNS.filter(({ type }) => type !== 'parking').filter((sign) => {
      const { facing, right } = readers(sign);
      return facing !== right;
    });
    expect(wrong).toEqual([]);
  });

  it('warn of a crossing at every school', () => {
    const schools = sites.filter(({ type }) => ['elementarySchool', 'highSchool', 'icelLisesi'].includes(type));
    expect(SCHOOL_ZONES.map(({ id }) => id).sort()).toEqual(schools.map(({ id }) => id).sort());
    for (const { id, road, s } of SCHOOL_ZONES) {
      const { x, z } = road.path.at(s);
      expect(CROSSWALKS.some((crosswalk) => crosswalk.road === road && crosswalk.s === s), id).toBe(true);
      expect(TRAFFIC_SIGNS.some((sign) => sign.type === 'school' && Math.hypot(sign.x - x, sign.z - z) < 60), id).toBe(true);
    }
  });

  it('show the car parks of Forum Mersin and the airport', () => {
    for (const id of ['forum', 'airport'] as const) {
      const at = landmarkPosition(id);
      expect(props.trafficSigns.filter(({ type, x, z }) => type === 'parking' && Math.hypot(x - at.x, z - at.z) < 150).length, id).toBeGreaterThan(1);
    }
  });
});

describe('shops', () => {
  it('have Ciğerci Apocan across GMK Bulvarı from Forum Mersin, white on red', () => {
    const shop = CITY_SHOPS.find(({ spec }) => spec.shopName === 'CİĞERCİ APOCAN');
    if (!shop) return expect.fail('no shop');
    const { path } = roadById('gmk');
    const forum = landmarkPosition('forum');
    const [here, there] = [shop, forum].map(({ x, z }) => path.project(x, z));
    expect(Math.sign(here.offset)).toBe(-Math.sign(there.offset));
    expect(Math.abs(here.s - there.s)).toBeLessThan(30);
    expect(shop.spec).toMatchObject({ bigSign: true, signText: '#ffffff' });
    expect(parseInt(shop.spec.signBg.slice(1, 3), 16)).toBeGreaterThan(200);
  });

  it('can mostly be looked into', () => {
    expect(CITY_SHOPS.filter(({ spec }) => interiorOf(spec)).length).toBeGreaterThan(40);
  });
});
