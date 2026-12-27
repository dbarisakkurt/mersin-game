/** Money, repairs and going on with a saved game. */
import { expect, it } from 'vitest';
import { missions, sites } from '../../src/data/city/index.ts';
import { toWorld } from '../../src/world/plots.ts';
import { distance, usePlayer } from './support/player.mjs';

const session = usePlayer();
const text = (role) => session.game.role(role).textContent();
/** The amount runs to its new value. */
const money = async () => {
  await session.game.step(0.8);
  return text('money');
};
const reload = async () => {
  const { page, step } = session.game;
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__modelAssetsSettled === true, null, { polling: 50, timeout: 30000 });
  await page.addStyleTag({ content: '* { transition: none !important; }' });
  await step(0.1);
};

it('pays for a box, and goes on after the page was closed', async () => {
  const { game } = session;
  expect(await game.role('continue').count()).toBe(0);
  await session.play();
  expect(await money()).toBe('₺500');
  const [{ x, z }] = missions.boxes;
  await game.page.evaluate(([px, pz]) => {
    const { player, car } = window.__mersin;
    player.position.set(px, 0, pz);
    car.position.set(px + 8, 0, pz);
    car.damage = 0.5;
  }, [x, z]);
  await game.step(0.1);
  expect(await money()).toBe('₺1,000');
  expect(await text('money-change')).toBe('+₺500');
  const before = await game.state();

  await reload();
  expect(await game.isShown('continue')).toBe(true);
  await game.role('continue').click();
  await game.step(0.1);
  expect(await money()).toBe('₺1,000');
  expect(await game.isShown('money-change')).toBe(false);
  expect(await text('mission-boxes')).toContain('1/5');
  const after = await game.state();
  expect(distance(after.player, before.player)).toBeLessThan(0.5);
  expect(distance(after.car, before.car)).toBeLessThan(0.5);
  expect(await game.page.evaluate(() => window.__mersin.car.damage)).toBeCloseTo(0.5);
});

it('goes on beside a stolen car that was parked, without a second one in its place', async () => {
  const { game } = session;
  await session.play();
  await game.page.evaluate(() => {
    const { world, player } = window.__mersin;
    const box = world.colliders.find(({ parked }) => parked?.data.body);
    player.position.set((box.minX + box.maxX) / 2 + 2.6, 0, (box.minZ + box.maxZ) / 2 + 2.6);
  });
  await game.step(0.05);
  await session.useCar();
  const plate = await game.page.evaluate(() => window.__mersin.car.model.data.plate);
  expect(plate).not.toBe('33 MRS 33');
  // Another one of the row may have been closer
  const spot = (await game.state()).car;
  await game.step(11);
  await reload();
  await game.role('continue').click();
  await game.step(0.5);
  const found = await game.page.evaluate(({ x, z }) => ({
    plate: window.__mersin.car.model.data.plate,
    parked: window.__mersin.world.colliders.filter((box) => box.parked && Math.hypot((box.minX + box.maxX) / 2 - x, (box.minZ + box.maxZ) / 2 - z) < 1).length,
  }), spot);
  expect(found).toEqual({ plate, parked: 0 });
  expect(distance((await game.state()).car, spot)).toBeLessThan(1);
});

it('erases the saved game only after asking', async () => {
  const { game } = session;
  await session.play();
  await game.page.evaluate(() => window.__mersin.wallet.earn(5000));
  await game.step(11);
  await reload();
  await game.role('menu-new-game').click();
  await game.role('character-next').click();
  await game.role('play').click();
  await game.step(0.1);
  expect(await game.isShown('title')).toBe(true);
  expect(await text('play')).toBe('Erase saved game?');
  await game.role('play').click();
  await game.step(0.1);
  expect(await game.isShown('title')).toBe(false);
  expect(await money()).toBe('₺500');
});

it('repairs the car at a petrol station for money', async () => {
  const { game } = session;
  await session.play();
  await session.walkToCar();
  await session.useCar();
  const site = sites.find(({ id }) => id === 'gasStation');
  const { x, z } = toWorld({ x: site.x, z: site.z, rotY: (site.rotDeg * Math.PI) / 180 }, 0, 17);
  await game.page.evaluate(([px, pz]) => {
    const { car } = window.__mersin;
    car.position.set(px, 0, pz);
    car.speed = 0;
    car.damage = 1;
  }, [x, z]);
  await game.step(0.1);
  expect(await text('mission-toast')).toBe('A repair costs ₺2,800, and you have ₺500');
  await game.tap('KeyG');
  expect(await game.page.evaluate(() => window.__mersin.car.damage)).toBe(1);
  await game.page.evaluate(() => window.__mersin.wallet.earn(3000));
  await game.step(0.1);
  expect(await text('mission-toast')).toBe('Press G to repair your car for ₺2,800');
  await game.tap('KeyG');
  expect(await text('mission-toast')).toBe('Car repaired for ₺2,800');
  expect(await money()).toBe('₺700');
  expect(await game.page.evaluate(() => window.__mersin.car.damage)).toBe(0);
});
