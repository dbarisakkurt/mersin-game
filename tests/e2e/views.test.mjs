/** Every fixed camera in views.json: looks as approved and stays within budget. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import views from '../../src/data/city/views.json';
import { expectToMatchBaseline } from './support/baseline.mjs';
import { openGame } from './support/game.mjs';

const DEFAULT_BUDGET = { calls: 3500, triangles: 750_000 };
/** Views that look across most of the city. */
const BUDGETS = {
  aerial: { calls: 4500, triangles: 1_200_000 },
  gar: { calls: 4500, triangles: 1_200_000 },
  kurtulus: { calls: 4500, triangles: 1_200_000 },
  // How many people and cars are around here changes with every new object in the city
  playground: { calls: 3500, triangles: 920_000 },
  gmk: { calls: 3500, triangles: 770_000 },
  courts: { calls: 3500, triangles: 785_000 },
  museum: { calls: 3500, triangles: 860_000 },
  mugdat: { calls: 3500, triangles: 830_000 },
  // A junction with cafés on two corners, and so with many people, and the pedestrian street with its lamps and trees
  telekom: { calls: 3500, triangles: 920_000 },
  // A parked bus with its seats behind clear windows
  fleet: { calls: 3500, triangles: 810_000 },
  // All of these look towards 1641. Sokak with its park, trees, parked cars and café guests
  sahil: { calls: 3500, triangles: 845_000 },
  'solar-heaters': { calls: 3500, triangles: 885_000 },
  starmucks: { calls: 3500, triangles: 850_000 },
  'sokak-1641': { calls: 3500, triangles: 900_000 },
  'suphi-corner': { calls: 3500, triangles: 915_000 },
  // 1641. and 1647. Sokak, with the houses, people and parked cars of both
  'sokak-1641-inonu': { calls: 3500, triangles: 815_000 },
  'sokak-1647-inonu': { calls: 3500, triangles: 815_000 },
  // Towards Sahil Yolu, with the cars and people that the new streets brought there
  navalMuseum: { calls: 3500, triangles: 790_000 },
  teagarden: { calls: 3500, triangles: 775_000 },
  // Along GMK Bulvarı, with however many cars happen to drive there
  'overpass-stairs': { calls: 3500, triangles: 860_000 },
  trafficlight: { calls: 3500, triangles: 820_000 },
  gym: { calls: 3500, triangles: 765_000 },
  hamburgerci: { calls: 3500, triangles: 810_000 },
  'childrens-park': { calls: 3500, triangles: 765_000 },
  // The whole village with its woods, and the grass, shrubs and young trees between the houses
  camliyayla: { calls: 3500, triangles: 970_000 },
  namrun: { calls: 3500, triangles: 830_000 },
  'camliyayla-town-hall': { calls: 3500, triangles: 860_000 },
  'camliyayla-quote': { calls: 3500, triangles: 860_000 },
  'camliyayla-restaurant': { calls: 3500, triangles: 1_000_000 },
  'camliyayla-sikma': { calls: 3500, triangles: 890_000 },
  'camliyayla-melon': { calls: 3500, triangles: 840_000 },
  // Along Sahil Yolu, with guests on the stools
  'dugun-salonu': { calls: 3500, triangles: 765_000 },
  'yaya-yolu': { calls: 3500, triangles: 765_000 },
  'kuvayi-milliye': { calls: 3500, triangles: 800_000 },
  pub: { calls: 3500, triangles: 910_000 },
  'pub-street': { calls: 3500, triangles: 900_000 },
};

let game;
beforeAll(async () => {
  game = await openGame({ viewport: { width: 640, height: 360 } });
});
afterAll(() => game?.close());

describe.each(Object.keys(views.shots))('%s view', (name) => {
  it('matches its approved image', async () => {
    await game.showView(name);
    await expectToMatchBaseline(game.page, `view-${name}`);
  });

  it('stays within the render budget', async () => {
    await game.showView(name);
    const { calls, triangles } = await game.page.evaluate(() => window.__mersin.picture.stats);
    const budget = BUDGETS[name] ?? DEFAULT_BUDGET;
    expect(calls).toBeGreaterThan(0);
    expect(calls).toBeLessThanOrEqual(budget.calls);
    expect(triangles).toBeGreaterThan(0);
    expect(triangles).toBeLessThanOrEqual(budget.triangles);
  });
});

it('reports no browser errors', () => {
  expect(game.problems).toEqual([]);
});
