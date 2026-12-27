/** The direction signs over the main crossroads, and the solar water heaters on the roofs. */
import { describe, expect, it } from 'vitest';
import { props } from '../../src/data/city';
import { SOLAR_HEATERS } from '../../src/world/build/solarHeaters';
import { CITY_BLOCKS, CITY_SHOPS, houseOf } from '../../src/world/cityBlocks';
import { resolvePlacement } from '../../src/world/layout';
import { toLocal, toWorld } from '../../src/world/plots';
import { MAIN_JUNCTIONS, onRoad, roundaboutAt, roadById } from '../../src/world/roadNetwork';

describe('direction signs', () => {
  it('stand on the pavement, with the boards over their own side of the road', () => {
    expect(props.overheadSigns.length).toBeGreaterThan(15);
    for (const sign of props.overheadSigns) {
      const at = resolvePlacement(sign);
      const label = `${sign.on} at ${sign.x}, ${sign.z}`;
      expect(onRoad(at.x, at.z, 0.5), label).toBe(false);
      const road = roadById(sign.on ?? '');
      for (const reach of [2.5, 11]) {
        const { x, z } = toWorld(at, -reach, 0);
        const { distance, offset } = road.path.project(x, z);
        expect(distance, label).toBeLessThan(road.width / 2);
        expect(Math.sign(offset), label).toBe(Math.sign(sign.offset ?? 0));
      }
    }
  });

  it('only point where a road goes at the crossroads ahead', () => {
    for (const sign of props.overheadSigns) {
      const road = roadById(sign.on ?? '');
      const travel = Math.sign(sign.offset ?? 0);
      const { s } = road.path.project(sign.x, sign.z);
      const label = `${sign.on} at ${sign.x}, ${sign.z}`;
      const ahead = MAIN_JUNCTIONS.flatMap(({ a, b, sA, sB, x, z }) => {
        const middle = a === road ? sA : b === road ? sB : null;
        const distance = middle === null ? -1 : (middle - s) * travel;
        return distance > 20 && distance < 90 ? [{ distance, x, z }] : [];
      }).sort((one, other) => one.distance - other.distance)[0];
      expect(ahead, label).toBeDefined();
      // Drivers go towards the local -Z of the sign
      const { rotY } = resolvePlacement(sign);
      const ring = roundaboutAt(ahead.x, ahead.z);
      const there = (x: number, z: number): boolean => {
        const point = toWorld({ x: ahead.x, z: ahead.z, rotY }, x, z);
        // On a roundabout every direction is asphalt, so look for a way out on that side
        if (ring) return ring.arms.some(({ angle }) => Math.cos(angle - Math.atan2(point.z - ahead.z, point.x - ahead.x)) > 0.6);
        return onRoad(point.x, point.z);
      };
      expect(there(-24, 0), `left, ${label}`).toBe(Boolean(sign.left));
      expect(there(24, 0), `right, ${label}`).toBe(Boolean(sign.right));
      expect(there(0, -24), `ahead, ${label}`).toBe(Boolean(sign.ahead));
    }
  });
});

describe('solar water heaters', () => {
  it('stand on some of the roofs, inside the parapet and beside the stair tower', () => {
    const houses = [...CITY_BLOCKS, ...CITY_SHOPS.flatMap((shop) => houseOf(shop) ?? [])];
    const cells = new Map<string, typeof houses>();
    for (const house of houses) {
      const key = `${Math.round(house.x / 40)}:${Math.round(house.z / 40)}`;
      cells.set(key, [...(cells.get(key) ?? []), house]);
    }
    const used = new Set<object>();
    for (const { x, z } of SOLAR_HEATERS) {
      const near = [-1, 0, 1].flatMap((i) => [-1, 0, 1].flatMap((k) => cells.get(`${Math.round(x / 40) + i}:${Math.round(z / 40) + k}`) ?? []));
      const house = near.find((candidate) => {
        const local = toLocal(candidate, x, z);
        return Math.abs(local.x) < candidate.width / 2 - 1.9 && Math.abs(local.z) < candidate.depth / 2 - 1.9;
      });
      if (!house) return expect.fail(`heater at ${x}, ${z} is on no roof`);
      used.add(house);
      const local = toLocal(house, x, z);
      const besideTower = Math.abs(local.x + house.width * 0.18) > 3.9 || Math.abs(local.z + house.depth * 0.12) > 3.6;
      expect(besideTower, `${x}, ${z}`).toBe(true);
    }
    expect(used.size / houses.length).toBeGreaterThan(0.4);
    expect(used.size / houses.length).toBeLessThan(0.8);
  });
});
