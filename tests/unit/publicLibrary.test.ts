/** Mersin İl Halk Kütüphanesi, which took the place of a house with a market across from the Gar. */
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { sites } from '../../src/data/city';
import { touchesCollider } from '../../src/systems/collision';
import type { CityContext } from '../../src/world/build/place';
import { CITY_BLOCKS, CITY_SHOPS } from '../../src/world/cityBlocks';
import { landmarkPosition, SITE_PLOTS } from '../../src/world/layout';
import { plotsOverlap, plotToPath, toLocal } from '../../src/world/plots';
import { roadById } from '../../src/world/roadNetwork';
import { stubCanvas } from './support';

beforeAll(stubCanvas);
afterAll(() => vi.unstubAllGlobals());

const plot = SITE_PLOTS.find(({ id }) => id === 'library')!;

it('stands on İstiklal Caddesi with its front towards the Gar', () => {
  const street = roadById('istiklal');
  expect(plotToPath(plot, street.path) - street.width / 2 - street.walk).toBeLessThan(2);
  const gar = landmarkPosition('gar');
  expect(toLocal(plot, gar.x, gar.z).z).toBeGreaterThan(plot.depth / 2);
  expect(toLocal(gar, plot.x, plot.z).z).toBeGreaterThan(0);
});

it('leaves no house on its ground', () => {
  for (const house of [...CITY_BLOCKS, ...CITY_SHOPS]) expect(plotsOverlap(plot, house, 1.5), `house at ${house.x}, ${house.z}`).toBe(false);
});

describe('the building', () => {
  const city: CityContext = { scene: new THREE.Scene(), colliders: [], buildings: [], parks: [], fountains: [] };
  beforeAll(async () => {
    const { buildPublicLibrary } = await import('../../src/world/items/publicLibrary');
    buildPublicLibrary(city, plot.width - 2, plot.depth - 2, sites.find(({ id }) => id === 'library')?.title ?? '');
  });

  it('stays on its plot', () => {
    const { min, max } = new THREE.Box3().setFromObject(city.scene.getObjectByName('public-library')!);
    expect(Math.max(-min.x, max.x)).toBeLessThanOrEqual(plot.width / 2 + 0.2);
    expect(Math.max(-min.z, max.z)).toBeLessThanOrEqual(plot.depth / 2);
  });

  it('lets one walk through the gate and below the arches, but not through the walls', () => {
    const blocked = (x: number, z: number): boolean => city.colliders.some((box) => touchesCollider(box, x, z, 0.4));
    for (let z = 10; z > 4.6; z -= 0.2) expect(blocked(0, z), `at ${z}`).toBe(false);
    expect(blocked(0, 4)).toBe(true);
    expect(blocked(1.75, 5.2)).toBe(true);
    expect(blocked(20, 4)).toBe(true);
  });

  it('is drawn in few pieces', () => {
    let [meshes, triangles] = [0, 0];
    city.scene.getObjectByName('public-library')!.traverse((part) => {
      if (!(part instanceof THREE.Mesh)) return;
      const geometry = part.geometry as THREE.BufferGeometry;
      meshes++;
      triangles += (geometry.index ?? geometry.getAttribute('position')).count / 3;
    });
    expect(meshes).toBeLessThan(25);
    expect(triangles).toBeLessThan(45_000);
  });
});
