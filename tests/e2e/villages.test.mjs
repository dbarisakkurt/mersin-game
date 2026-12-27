/** Kızkalesi and Çamlıyayla: the boat to the castle, and hills one can walk and drive on. */
import { expect, it } from 'vitest';
import { BOAT_FROM_BEACH, BOAT_FROM_ISLET, isletReach, ISLET } from '../../src/world/castleBoat.ts';
import { hillHeightAt } from '../../src/world/hills.ts';
import { roadById } from '../../src/world/roadNetwork.ts';
import { distance, usePlayer } from './support/player.mjs';

const session = usePlayer();
const place = (game, { x, y = 0, z }, yaw = 0) => game.page.evaluate((to) => window.__mersin.player.placeAt(to.x, to.y, to.z, to.yaw), { x, y, z, yaw });

it('takes the player to the castle in the sea, keeps them on the islet, and brings them back', async () => {
  const { game } = session;
  await session.play();
  await place(game, BOAT_FROM_BEACH);
  await game.step(0.1);
  const arrived = (await game.state()).player;
  expect(arrived.y).toBeCloseTo(ISLET.height, 1);
  expect(isletReach(arrived.x, arrived.z)).toBeLessThan(1);

  // Nobody gets into the water, however hard they try
  for (const key of ['KeyW', 'KeyD', 'KeyS', 'KeyA']) {
    await game.hold([key, 'ShiftLeft', 'Space'], 4);
    const { player } = await game.state();
    if (distance(player, BOAT_FROM_BEACH) < 12) break;
    expect(isletReach(player.x, player.z)).toBeLessThan(1);
    expect(player.y).toBeGreaterThan(ISLET.height - 0.1);
  }

  await place(game, BOAT_FROM_ISLET);
  await game.step(0.5);
  const { player } = await game.state();
  expect(player.y).toBeLessThan(0.2);
  expect(distance(player, BOAT_FROM_BEACH)).toBeLessThan(8);
});

it('lets the player walk and drive up the hills', async () => {
  const { game } = session;
  await session.play();
  // Away from the road, straight up the slope
  const start = { x: -200, z: -2420 };
  await place(game, { ...start, y: hillHeightAt(start.x, start.z) });
  await game.hold(['KeyW', 'ShiftLeft'], 3);
  const { player } = await game.state();
  expect(distance(player, start)).toBeGreaterThan(4);
  expect(Math.abs(player.y - hillHeightAt(player.x, player.z))).toBeLessThan(1.5);

  const road = roadById('camliyayla-yolu').path;
  const at = road.beside(300, 20);
  await game.page.evaluate(({ x, y, z, yaw }) => {
    const { car } = window.__mersin;
    car.position.set(x, y, z);
    car.yaw = yaw;
    car.speed = 0;
    window.__mersin.player.placeAt(x + 3, y, z, 0);
  }, { x: at.x, z: at.z, y: hillHeightAt(at.x, at.z), yaw: Math.atan2(-at.dz, at.dx) });
  await game.step(0.1);
  await session.useCar();
  await game.hold(['KeyW'], 3);
  const { car } = await game.state();
  expect(distance(car, at)).toBeGreaterThan(8);
  expect(Math.abs(car.y - hillHeightAt(car.x, car.z))).toBeLessThan(1.5);
});
