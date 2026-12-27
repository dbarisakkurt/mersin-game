/** All races and deliveries of the missions, driven along the route the game shows. */
import { expect, it } from 'vitest';
import { missions } from '../../src/data/city/index.ts';
import { findRoute, laneAt } from '../../src/systems/navigation.ts';
import { usePlayer } from './support/player.mjs';

const session = usePlayer();

it.each([...missions.races, ...missions.deliveries])('can get from $from.name to $to.name in time, without getting stuck', async ({ id, from, to, seconds }) => {
  const { game } = session;
  await session.play();
  await session.walkToCar();
  await session.useCar();
  await game.page.evaluate(({ x, z }) => {
    window.__mersin.car.position.set(x, 0, z);
    window.__mersin.car.speed = 0;
  }, from);
  await game.step(0.1);
  expect(await game.isShown('race-clock')).toBe(true);
  expect(await game.role('nav-detail').textContent()).toContain(to.name);

  const route = findRoute(from, to);
  const points = route.path.stations(0, route.path.length, 10).map((s) => {
    const { x, z } = route.path.beside(s, laneAt(route, s));
    return [x, z];
  });
  points.push([to.x, to.z]);
  const result = await session.drive(points);
  await game.step(0.1);
  expect(result, `stopped at ${result.at}`).toMatchObject({ reached: result.of });
  const status = await game.page.evaluate(() => window.__mersin.missions.status);
  expect(status.find((mission) => mission.id === id).done).toBe(true);
  expect(await game.isShown('race-clock')).toBe(false);
  // This careful driver holds 24 m/s and has no traffic; a player needs some room
  expect(result.minutes * 60, `${id} took ${(result.minutes * 60).toFixed(0)} s`).toBeLessThan(seconds * 0.8);
}, 120_000);
