/** Up to the roof of Metropol and down again, as a player does it. */
import { expect, it } from 'vitest';
import { ROOF_ENTRANCE, ROOF_EXIT, ROOF_HEIGHT } from '../../src/world/rooftop.ts';
import { distance, usePlayer } from './support/player.mjs';

const session = usePlayer();

it('takes the player to the roof, keeps them there, and brings them back', async () => {
  const { game } = session;
  await session.play();
  const stepOnto = (icon) => game.page.evaluate(({ x, y, z }) => window.__mersin.player.placeAt(x, y, z, 0), icon);
  await stepOnto(ROOF_ENTRANCE);
  await game.step(0.1);
  const arrived = (await game.state()).player;
  expect(arrived.y).toBeCloseTo(ROOF_HEIGHT, 1);

  // Sprint and jump against the barrier
  for (const key of ['KeyW', 'KeyD', 'KeyS', 'KeyA']) {
    await game.hold([key, 'ShiftLeft', 'Space'], 4);
    const { player } = await game.state();
    expect(player.y).toBeGreaterThan(ROOF_HEIGHT - 0.5);
    expect(distance(player, arrived)).toBeLessThan(45);
    if (distance(player, ROOF_EXIT) < 0.1) break;
  }

  await stepOnto(ROOF_EXIT);
  await game.step(0.5);
  const { player } = await game.state();
  expect(player.y).toBeLessThan(0.5);
  expect(distance(player, ROOF_ENTRANCE)).toBeLessThan(6);
});
