/** Day or night, chosen on the title screen. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { expectToMatchBaseline } from './support/baseline.mjs';
import { openGame } from './support/game.mjs';
import { usePlayer } from './support/player.mjs';

const exposure = (game) => game.page.evaluate(() => window.__mersin.renderer.toneMappingExposure);

describe('time of day', () => {
  const session = usePlayer();
  const choose = (time) => session.game.role('time-of-day').locator(`input[value="${time}"]`).check({ force: true });

  it('changes the city behind the title, and stays for the whole game', async () => {
    const { game } = session;
    expect(await game.role('time-of-day').locator('input:checked').inputValue()).toBe('day');
    const day = await exposure(game);
    await choose('night');
    await game.step(0.1);
    expect(await exposure(game)).not.toBe(day);
    await expectToMatchBaseline(game.page, 'ui-title-night');
    await session.play();
    expect(await game.isShown('hud')).toBe(true);
    expect(await game.role('title').evaluate((title) => title.inert)).toBe(true);
    expect(await exposure(game)).not.toBe(day);
  });

  it('lets the player drive with headlights', async () => {
    const { game } = session;
    await choose('night');
    await session.play();
    await session.walkToCar();
    await session.useCar();
    await game.step(0.5);
    await game.hold(['KeyW'], 1);
    expect(Math.abs((await game.state()).car.speed)).toBeGreaterThan(1);
    await expectToMatchBaseline(game.page, 'ui-driving-night');
  });
});

describe('night views', () => {
  let game;
  beforeAll(async () => {
    game = await openGame({ viewport: { width: 640, height: 360 } });
    await game.page.evaluate(() => window.__mersin.setTimeOfDay('night'));
  });
  afterAll(() => game?.close());

  it.each(['pub', 'gmk', 'metropol', 'camliyayla'])('%s matches its approved image', async (name) => {
    await game.showView(name);
    await expectToMatchBaseline(game.page, `night-${name}`);
  });

  // The images belong to views.test.mjs, so only that one may approve them
  it.skipIf(process.env.UPDATE_BASELINES === '1').each(['mugdat', 'pub', 'metropol'])('%s looks as before when the day comes back', async (name) => {
    await game.page.evaluate(() => window.__mersin.setTimeOfDay('day'));
    await game.showView(name);
    await expectToMatchBaseline(game.page, `view-${name}`);
  });

  it('reports no browser errors', () => {
    expect(game.problems).toEqual([]);
  });
});
