/** Yurtkur Mersin Müdürlüğü, which took the place of two houses on GMK Bulvarı. */
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { sites } from '../../src/data/city';
import { touchesCollider } from '../../src/systems/collision';
import type { CityContext } from '../../src/world/build/place';
import { CITY_BLOCKS, CITY_SHOPS } from '../../src/world/cityBlocks';
import { SITE_PLOTS } from '../../src/world/layout';
import { plotsOverlap, plotToPath, toLocal } from '../../src/world/plots';
import { roadById, ROADS } from '../../src/world/roadNetwork';
import { stubCanvas } from './support';

beforeAll(stubCanvas);
afterAll(() => vi.unstubAllGlobals());

const plot = SITE_PLOTS.find(({ id }) => id === 'yurtkur')!;
const gmk = roadById('gmk');

it('stands on GMK Bulvarı with its front to the street', () => {
  expect(plotToPath(plot, gmk.path) - gmk.width / 2 - gmk.walk).toBeLessThan(2);
  const { s } = gmk.path.project(plot.x, plot.z);
  const street = gmk.path.at(s);
  expect(toLocal(plot, street.x, street.z).z).toBeGreaterThan(plot.depth / 2);
});

it('stands between Soğuksu and Zeytinli Bahçe Caddesi', () => {
  // Where each avenue comes closest to the boulevard
  const reaches = (label: string): number => {
    const points = ROADS.filter((road) => road.label === label).flatMap(({ path }) => path.points);
    expect(points.length).toBeGreaterThan(0);
    const spots = points.map(([x, z]) => gmk.path.project(x, z));
    return spots.reduce((best, spot) => (spot.distance < best.distance ? spot : best)).s;
  };
  const { s } = gmk.path.project(plot.x, plot.z);
  expect(s).toBeGreaterThan(reaches('Soğuksu Cd.') + plot.width / 2);
  expect(s).toBeLessThan(reaches('Zeytinli Bahçe Cd.') - plot.width / 2);
});

it('leaves no house on its ground', () => {
  for (const house of [...CITY_BLOCKS, ...CITY_SHOPS]) expect(plotsOverlap(plot, house, 1.5), `house at ${house.x}, ${house.z}`).toBe(false);
});

describe('the building', () => {
  const city: CityContext = { scene: new THREE.Scene(), colliders: [], buildings: [], parks: [], fountains: [] };
  beforeAll(async () => {
    const { buildYurtkur } = await import('../../src/world/items/yurtkur');
    const site = sites.find(({ id }) => id === 'yurtkur');
    buildYurtkur(city, plot.width - 2, plot.depth - 2, site?.title ?? '', site?.subtitle ?? '');
  });

  it('stays on its plot', () => {
    const { min, max } = new THREE.Box3().setFromObject(city.scene.getObjectByName('yurtkur')!);
    expect(Math.max(-min.x, max.x)).toBeLessThanOrEqual(plot.width / 2);
    expect(Math.max(-min.z, max.z)).toBeLessThanOrEqual(plot.depth / 2);
  });

  it('lets one walk through the gate to the door, but not through the fence or the walls', () => {
    const blocked = (x: number, z: number): boolean => city.colliders.some((box) => touchesCollider(box, x, z, 0.4));
    for (let z = 11.5; z > 5.5; z -= 0.2) expect(blocked(16.3, z), `at ${z}`).toBe(false);
    expect(blocked(16.3, 5)).toBe(true);
    expect(blocked(-15, 10.6)).toBe(true);
    expect(blocked(1, -4)).toBe(true);
  });

  it('is drawn in few pieces', () => {
    let [meshes, triangles] = [0, 0];
    city.scene.getObjectByName('yurtkur')!.traverse((part) => {
      if (!(part instanceof THREE.Mesh)) return;
      const geometry = part.geometry as THREE.BufferGeometry;
      meshes++;
      triangles += (geometry.index ?? geometry.getAttribute('position')).count / 3;
    });
    expect(meshes).toBeLessThan(30);
    expect(triangles).toBeLessThan(30_000);
  });
});
