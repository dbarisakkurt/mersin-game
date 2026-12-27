/** Buying food at a shop, and delivering tantuni. */
import { expect, it } from 'vitest';
import { missions } from '../../src/data/city/index.ts';
import { CITY_SHOPS } from '../../src/world/cityBlocks.ts';
import { toWorld } from '../../src/world/plots.ts';
import { expectToMatchBaseline } from './support/baseline.mjs';
import { usePlayer } from './support/player.mjs';

const session = usePlayer();
const text = (role) => session.game.role(role).textContent();
/** The amount runs to its new value. */
const money = async () => {
  await session.game.step(0.8);
  return text('money');
};
const put = (who, { x, z }) => session.game.page.evaluate(([target, px, pz]) => {
  window.__mersin[target].position.set(px, 0, pz);
  window.__mersin[target].speed = 0;
}, [who, x, z]);

it('sells tantuni and şalgam in front of a shop, as long as there is money', async () => {
  const { game } = session;
  await session.play();
  // Its front faces south, where the camera stands
  const shop = CITY_SHOPS.find(({ spec, rotY }) => spec.sells?.join() === 'tantuni,salgam' && Math.cos(rotY) > 0);
  await put('player', toWorld(shop, 0, shop.depth / 2 + 4));
  await game.step(0.5);
  expect(await text('mission-toast')).toBe('Press 1 for tantuni (₺150), 2 for şalgam (₺40)');
  await expectToMatchBaseline(game.page, 'ui-food');
  await game.tap('Digit1');
  expect(await money()).toBe('₺350');
  expect(await text('mission-toast')).toBe('You bought tantuni for ₺150. Enjoy!');
  await game.tap('Digit2');
  expect(await money()).toBe('₺310');
  await game.tap('Digit1');
  await game.tap('Digit1');
  await game.tap('Digit1');
  expect(await money()).toBe('₺10');
  expect(await text('mission-toast')).toBe('Tantuni costs ₺150, and you have ₺10');
});

it('pays for tantuni delivered in time, apart from the five missions', async () => {
  const { game } = session;
  const [{ id, from, to, reward }] = missions.deliveries;
  await session.play();
  await session.walkToCar();
  await session.useCar();
  await put('car', from);
  await game.step(0.1);
  expect(await text('mission-toast')).toContain('Hot tantuni on board!');
  expect(await game.isShown('race-clock')).toBe(true);
  await put('car', to);
  await game.step(0.1);
  expect(await text('mission-toast')).toContain('Tantuni delivered in');
  expect(await text(`mission-${id}`)).toContain('✓');
  expect(await text('side-missions-done')).toBe('1/3');
  expect(await text('missions-done')).toBe('0/5');
  expect(await money()).toBe(`₺${(500 + reward).toLocaleString('en-US')}`);
});
