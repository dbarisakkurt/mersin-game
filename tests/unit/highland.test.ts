/** The wild plants of Çamlıyayla. */
import { describe, expect, it } from 'vitest';
import { HIGHLAND_KINDS, HIGHLAND_PLANTS, HIGHLAND_REACH, type HighlandKind } from '../../src/world/highland';
import { hillHeightAt } from '../../src/world/hills';
import { plotDistance } from '../../src/world/plots';
import { onRoad, roadById } from '../../src/world/roadNetwork';
import { villages } from '../../src/data/city';
import { VILLAGE_HOUSES } from '../../src/world/villages';

const count = (...kinds: HighlandKind[]): number => HIGHLAND_PLANTS.filter(({ kind }) => kinds.includes(kind)).length;

describe('Highland plants', () => {
  it('are many different ones, more of the small than of the big', () => {
    for (const kind of HIGHLAND_KINDS) expect(count(kind), kind).toBeGreaterThan(50);
    expect(count('grass', 'dryGrass')).toBeGreaterThan(HIGHLAND_PLANTS.length * 0.4);
    expect(count('youngPine', 'youngOak', 'wildPear')).toBeLessThan(HIGHLAND_PLANTS.length * 0.05);
  });

  it('grow on the ground, off the streets and outside the houses', () => {
    const houses = VILLAGE_HOUSES.filter(({ village }) => village === 'camliyayla');
    const misplaced = HIGHLAND_PLANTS.filter(({ x, y, z }) =>
      onRoad(x, z) || Math.abs(y - hillHeightAt(x, z)) > 0.001 ||
      houses.some((house) => Math.abs(house.x - x) < 20 && Math.abs(house.z - z) < 20 && plotDistance(house, x, z) <= 0));
    expect(misplaced).toEqual([]);
  });

  it('stay near the streets of the mountain village', () => {
    const paths = villages.villages.filter(({ style }) => style === 'mountain').flatMap(({ roads }) => roads.map((id) => roadById(id).path));
    const sample = HIGHLAND_PLANTS.filter((_, i) => i % 20 === 0);
    for (const { x, z } of sample) expect(Math.min(...paths.map((path) => path.project(x, z).distance))).toBeLessThanOrEqual(HIGHLAND_REACH);
  });
});
