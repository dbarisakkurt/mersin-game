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
  playground: { calls: 3500, triangles: 775_000 },
  // A junction with cafés on two corners, and so with many people
  telekom: { calls: 3500, triangles: 800_000 },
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
    const { calls, triangles } = await game.page.evaluate(() => window.__mersin.renderer.info.render);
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
