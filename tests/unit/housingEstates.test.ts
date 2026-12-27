/** The "siteler" on Hüseyin Okan Merzeci Bulvarı: equal houses behind a wall with one gate. */
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { sites } from '../../src/data/city';
import type { CityContext } from '../../src/world/build/place';
import { BLOCK_VARIANTS, CITY_BLOCKS, CITY_SHOPS } from '../../src/world/cityBlocks';
import { OPEN_GROUNDS, SITE_PLOTS } from '../../src/world/layout';
import { plotDistance, plotToPath, plotsOverlap } from '../../src/world/plots';
import { ROADS } from '../../src/world/roadNetwork';
import { pavementParking, streetParking } from '../../src/world/streetParking';
import { stubCanvas } from './support';

beforeAll(stubCanvas);
afterAll(() => vi.unstubAllGlobals());

const estates = sites.filter(({ type }) => type === 'housingEstate');

it('has several of them along the boulevard, each with its gate at the kerb', () => {
  expect(estates.length).toBeGreaterThanOrEqual(3);
  const street = ROADS.find(({ label }) => label === 'Hüseyin Okan Merzeci Bulvarı');
  if (!street) return expect.fail('no boulevard');
  for (const { id } of estates) {
    const [plot, gate] = [SITE_PLOTS, OPEN_GROUNDS].map((grounds) => grounds.find((each) => each.id === id));
    if (!plot || !gate) return expect.fail(`${id} has no plot or no gate`);
    expect(plotToPath(plot, street.path) - street.width / 2, id).toBeLessThan(6);
    expect(plotToPath(gate, street.path) - street.width / 2, id).toBeLessThan(1);
    // The drive is in the middle, with room for the length of a car on both sides
    const drive = { ...gate, width: 7 };
    for (const car of [...streetParking(), ...pavementParking()]) expect(plotDistance(drive, car.x, car.z), `car in front of ${id}`).toBeGreaterThan(2.2);
    for (const house of [...CITY_BLOCKS, ...CITY_SHOPS]) if (plotsOverlap(plot, house, 1.5)) expect.fail(`house at ${house.x}, ${house.z} is too close to ${id}`);
  }
});

it('gives no two houses of the city the same number', () => {
  expect(new Set(CITY_BLOCKS.map(({ seed }) => seed)).size).toBe(CITY_BLOCKS.length);
});

describe.each(estates.map((site) => [site.id, site] as const))('%s', (_, site) => {
  const { plot: [minX, minZ, maxX, maxZ], gate = [], blocks, house = -1 } = site;
  const [width, depth] = [maxX - minX - 2, maxZ - minZ - 2];
  const city: CityContext = { scene: new THREE.Scene(), colliders: [], buildings: [], parks: [], fountains: [] };
  beforeAll(async () => {
    const { buildHousingEstate } = await import('../../src/world/build/housingEstate');
    buildHousingEstate(city, width, depth, site);
  });
  /** Whether a car as wide as 2 m, or someone on foot, is stopped here. The arm of the barrier goes up by itself. */
  const blocked = (x: number, z: number, reach: number): boolean =>
    city.colliders.some((box) => {
      if (box.label?.startsWith('parking gate arm')) return false;
      const turned = Math.abs(Math.sin(box.rotY ?? 0)) > 0.5;
      const [halfX, halfZ] = [(box.maxX - box.minX) / 2, (box.maxZ - box.minZ) / 2];
      return Math.abs(x - (box.minX + box.maxX) / 2) < (turned ? halfZ : halfX) + reach && Math.abs(z - (box.minZ + box.maxZ) / 2) < (turned ? halfX : halfZ) + reach;
    });

  it('has two or three equal houses without shops', () => {
    expect([2, 3]).toContain(blocks);
    expect(BLOCK_VARIANTS[house].shop).toBeNull();
    expect(city.buildings).toHaveLength(blocks ?? 0);
    expect(new Set(city.buildings.map((each) => `${each.width}|${each.depth}|${each.color}`)).size).toBe(1);
  });

  it('can only be entered at the gate, also by car', () => {
    const [edgeX, edgeZ] = [width / 2 - 0.3, depth / 2 - 0.3];
    for (let x = -edgeX; x <= edgeX; x += 0.25) {
      expect(blocked(x, -edgeZ, 0.3), `back at ${x}`).toBe(true);
      if (Math.abs(x - (gate[0] + gate[2]) / 2) > 4) expect(blocked(x, edgeZ, 0.3), `front at ${x}`).toBe(true);
    }
    for (let z = -edgeZ; z <= edgeZ; z += 0.25) for (const x of [-edgeX, edgeX]) expect(blocked(x, z, 0.3), `side at ${z}`).toBe(true);
    for (let z = maxZ; z > 3; z -= 0.25) expect(blocked((gate[0] + gate[2]) / 2, z, 1), `drive at ${z}`).toBe(false);
  });

  it('leaves the doors of the houses free', () => {
    for (const { x, z, depth: houseDepth } of city.buildings) expect(blocked(x, z + houseDepth / 2 + 1, 0.4)).toBe(false);
  });
});
