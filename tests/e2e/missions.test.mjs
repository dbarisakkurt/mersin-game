/** The missions in the running game. */
import { describe, expect, it } from 'vitest';
import { missions } from '../../src/data/city/index.ts';
import views from '../../src/data/city/views.json';
import { LANDMARK_INFOS } from '../../src/world/landmarkInfo.ts';
import { expectToMatchBaseline } from './support/baseline.mjs';
import { distance, usePlayer } from './support/player.mjs';

const session = usePlayer();
const put = (who, { x, z }) => session.game.page.evaluate(([name, px, pz]) => {
  window.__mersin[name].position.set(px, 0, pz);
  if (name === 'car') window.__mersin.car.speed = 0;
}, [who, x, z]);
const text = (role) => session.game.role(role).textContent();
const drive = async () => {
  await session.walkToCar();
  await session.useCar();
};

describe('boxes', () => {
  it('can be hit on foot and by car, with nothing in the way', async () => {
    const { game } = session;
    await session.play();
    expect(await text('mission-boxes')).toContain('0/5');
    const blocked = await game.page.evaluate((boxes) => boxes.filter(({ x, z }) =>
      window.__mersin.world.colliderGrid.near(x, z).some((c) =>
        Math.hypot(Math.max(c.minX - x, 0, x - c.maxX), Math.max(c.minZ - z, 0, z - c.maxZ)) < 3)), missions.boxes);
    expect(blocked).toEqual([]);

    const [first, second] = missions.boxes;
    await put('player', { x: first.x, z: first.z + 4 });
    await game.step(0.6);
    await expectToMatchBaseline(game.page, 'ui-mission-box');
    // The camera looks north
    await game.hold(['KeyW'], 1);
    expect(await text('mission-boxes')).toContain('1/5');
    expect(await text('mission-toast')).toBe('Box found! 1 of 5');

    await put('player', views.spawn.player);
    await game.step(0.1);
    await drive();
    await put('car', second);
    await game.step(0.1);
    expect(await text('mission-boxes')).toContain('2/5');
  });
});

describe('races', () => {
  it('start in the ring, wait while the map is open, and can be lost and tried again', async () => {
    const { game } = session;
    const [{ from, seconds }] = missions.races;
    await session.play();
    await put('player', from);
    await game.step(0.1);
    expect(await text('mission-toast')).toBe('Come here by car to start the race');
    expect(await game.isShown('race-clock')).toBe(false);
    await put('player', views.spawn.player);
    await game.step(0.1);
    await drive();
    await put('car', from);
    await game.step(1);
    expect(await game.isShown('race-clock')).toBe(true);
    const left = await game.page.evaluate(() => window.__mersin.missions.running.left);
    expect(left).toBeCloseTo(seconds - 1, 0);
    await expectToMatchBaseline(game.page, 'ui-race');

    await game.tap('Tab');
    await game.step(3);
    expect(await game.page.evaluate(() => window.__mersin.missions.running.left)).toBeCloseTo(left, 0);
    await game.tap('Tab');
    await game.tap('KeyR');
    expect(await game.isShown('race-clock')).toBe(false);
    expect(await text('mission-toast')).toContain('Race cancelled');
    expect(await game.isShown('nav-panel')).toBe(false);

    await put('car', from);
    await game.step(0.1);
    await put('car', views.spawn.car);
    await game.step(seconds + 1);
    expect(await game.isShown('race-clock')).toBe(false);
    expect(await text('mission-toast')).toContain('Time is up!');
  });
});

it('shows the way to the next goal of a mission', async () => {
  const { game } = session;
  await session.play();
  await game.tap('KeyJ');
  await game.role('mission-landmarks').locator('button').click();
  await game.step(0.05);
  expect(await game.isShown('nav-panel')).toBe(true);
  // The list closes, and leaves the mission that was chosen
  expect(await game.role('mission-landmarks').isVisible()).toBe(true);
  expect(await game.role('mission-boxes').isVisible()).toBe(false);
});

it('ends the game when all five missions are done, and lets the player go on', async () => {
  const { game } = session;
  await session.play();
  for (const box of missions.boxes) {
    await put('player', box);
    await game.step(0.05);
  }
  for (const info of LANDMARK_INFOS) {
    await put('player', info);
    await game.step(0.05);
    expect(await game.isShown('landmark-info-modal'), info.id).toBe(true);
    await game.tap('Escape');
  }
  expect(await text('missions-done')).toBe('2/5');
  await put('player', views.spawn.player);
  await game.step(0.1);
  await drive();
  for (const { from, to } of missions.races) {
    expect(await game.isShown('finale')).toBe(false);
    // Passing traffic may push the car, which then has to stop in the ring again
    for (let tries = 0; tries < 5 && !(await game.isShown('race-clock')); tries++) {
      await put('car', from);
      await game.step(0.1);
    }
    expect(await game.isShown('race-clock'), from.name).toBe(true);
    await put('car', to);
    await game.step(0.05);
  }
  expect(await text('missions-done')).toBe('5/5');
  expect(await game.isShown('finale')).toBe(true);
  await expectToMatchBaseline(game.page, 'ui-finale');

  const { car } = await game.state();
  await game.hold(['KeyW'], 0.5);
  expect(distance((await game.state()).car, car)).toBeLessThan(0.1);
  await game.role('finale-close').click();
  await game.step(0.05);
  expect(await game.isShown('finale')).toBe(false);
  await game.hold(['KeyS'], 1);
  expect(distance((await game.state()).car, car)).toBeGreaterThan(0.3);
});
