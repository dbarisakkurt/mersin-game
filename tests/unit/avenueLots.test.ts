/** The plots along 13. Cadde, where the houses stand apart. */
import { describe, expect, it } from 'vitest';
import { avenues } from '../../src/data/city';
import { AVENUE_LOTS } from '../../src/world/avenueLots';
import { BLOCK_VARIANTS, CITY_BLOCKS, CITY_SHOPS } from '../../src/world/cityBlocks';
import { LANDMARK_PLOTS, SITE_PLOTS } from '../../src/world/layout';
import { plotContains, plotCorners, plotsOverlap } from '../../src/world/plots';
import { plotIsFree, roadById } from '../../src/world/roadNetwork';

describe.each(avenues)('plots along $road', ({ road, left, right }) => {
  const { path, width, walk } = roadById(road);
  const lots = AVENUE_LOTS.filter((lot) => lot.road === road);
  const onLot = CITY_BLOCKS.filter(({ x, z }) => lots.some((lot) => plotContains(lot, x, z)));

  it('lie one after the other', () => {
    for (const row of [left, right]) {
      row.forEach(({ from, to }, i) => {
        expect(to).toBeGreaterThan(from);
        expect(from).toBeGreaterThanOrEqual(row[i - 1]?.to ?? 0);
      });
    }
  });

  it('keep off the streets, the public buildings and each other', () => {
    lots.forEach((lot, i) => {
      const at = `${lot.kind} at ${lot.x}, ${lot.z}`;
      expect(plotIsFree(lot, { gap: 0.2 }), at).toBe(true);
      for (const other of [...SITE_PLOTS, ...LANDMARK_PLOTS, ...lots.slice(i + 1)]) if (plotsOverlap(lot, other)) expect.fail(`${at} overlaps ${other.x}, ${other.z}`);
    });
  });

  it('have every house whole on its plot, and no other house', () => {
    for (const house of [...CITY_BLOCKS, ...CITY_SHOPS]) {
      const lot = lots.find((candidate) => plotsOverlap(candidate, house));
      if (lot && !plotCorners(house).every(({ x, z }) => plotContains(lot, x, z, 0.01))) expect.fail(`house at ${house.x}, ${house.z} on ${lot.kind}`);
    }
    for (const lot of lots) {
      const houses = onLot.filter(({ x, z }) => plotContains(lot, x, z)).length;
      if (['empty', 'grove'].includes(lot.kind)) expect(houses).toBe(0);
      else expect(houses, `${lot.kind} at ${lot.x}, ${lot.z}`).toBeGreaterThan(0);
    }
  });

  it('are open: the high houses stand far from the street and houses fill a small part of the ground', () => {
    const area = (plots: ReadonlyArray<{ width: number; depth: number }>): number => plots.reduce((sum, plot) => sum + plot.width * plot.depth, 0);
    expect(area(onLot) / area(lots)).toBeLessThan(0.25);
    for (const house of onLot) {
      if (BLOCK_VARIANTS[house.variant].floors < 8) continue;
      expect(path.project(house.x, house.z).distance - house.depth / 2 - width / 2 - walk).toBeGreaterThan(18);
    }
  });
});
