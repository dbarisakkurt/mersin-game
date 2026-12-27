/** Choosing where to begin on the title screen. */
import { expect, it } from 'vitest';
import views from '../../src/data/city/views.json';
import { distance, usePlayer } from './support/player.mjs';

const session = usePlayer();
const starts = [views.spawn, ...views.otherStarts];

it.each(starts)('begins at $name, where one can walk to the car and drive off', async ({ name, player, car }) => {
  const { game } = session;
  expect(await game.role('start-point').locator('label').allTextContents()).toEqual(starts.map((start) => start.name));
  await session.play(name);
  const begun = await game.state();
  expect(distance(begun.player, player)).toBeLessThan(0.1);
  expect(distance(begun.car, car)).toBeLessThan(0.1);
  // The camera is there too, and not still on its way
  const camera = await game.page.evaluate(() => window.__mersin.camera.position.toArray());
  expect(Math.hypot(camera[0] - player.x, camera[2] - player.z)).toBeLessThan(12);

  await session.walkToCar();
  expect(await game.isShown('prompt')).toBe(true);
  await session.useCar();
  expect(await game.isShown('speed-panel')).toBe(true);
  await game.hold(['KeyW'], 1.5);
  expect(distance((await game.state()).car, car)).toBeGreaterThan(5);

  await game.tap('KeyR');
  expect(distance((await game.state()).car, car)).toBeLessThan(0.1);
});
