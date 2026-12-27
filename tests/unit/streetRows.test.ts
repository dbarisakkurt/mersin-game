/** Kuvayi Milliye Caddesi and Çiftçiler Caddesi, where the houses stand close together. */
import { describe, expect, it } from 'vitest';
import { streetRows } from '../../src/data/city';
import { BLOCK_VARIANTS, CITY_BLOCKS } from '../../src/world/cityBlocks';
import { plotToPath } from '../../src/world/plots';
import { roadById } from '../../src/world/roadNetwork';

describe.each(streetRows)('houses along $road', ({ road, sections }) => {
  const { path, width, walk } = roadById(road);
  const front = CITY_BLOCKS.filter((house) => plotToPath(house, path) < width / 2 + walk + 4).map((house) => ({
    ...house, floors: BLOCK_VARIANTS[house.variant].floors, shop: BLOCK_VARIANTS[house.variant].shop, s: path.project(house.x, house.z).s,
  }));

  it('has sections one after the other, to its end', () => {
    sections.forEach(({ to, floors, gap }, i) => {
      expect(to).toBeGreaterThan(sections[i - 1]?.to ?? 0);
      expect(floors[1]).toBeGreaterThanOrEqual(floors[0]);
      expect(gap[1]).toBeGreaterThanOrEqual(gap[0]);
    });
    expect(sections[sections.length - 1].to).toBeGreaterThan(path.length - 2);
  });

  it('are as high as their part of the street', () => {
    expect(front.length).toBeGreaterThan(path.length / 60);
    // Those of a side street may stand at the corner
    const fitting = front.filter(({ s, floors }) => sections.some(({ to, floors: [low, high] }, i) => s > (sections[i - 1]?.to ?? 0) - 20 && s < to + 20 && floors >= low && floors <= high));
    expect(fitting.length / front.length).toBeGreaterThan(0.7);
  });

  it('mostly have shops', () => {
    expect(front.filter(({ shop }) => shop !== null).length / front.length).toBeGreaterThan(0.35);
  });
});

it('puts tin roofs on low houses only', () => {
  const roofs = CITY_BLOCKS.filter(({ canopy }) => canopy);
  expect(roofs.length).toBeGreaterThan(20);
  for (const { variant } of roofs) expect(BLOCK_VARIANTS[variant].floors).toBeLessThanOrEqual(5);
});
