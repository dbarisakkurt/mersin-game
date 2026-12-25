/** Stealing cars, the way a player does it. */
import { describe, expect, it } from 'vitest';
import views from '../../src/data/city/views.json';
import { distance, usePlayer } from './support/player.mjs';

const session = usePlayer();
const model = () => session.game.page.evaluate(() => {
  const { data, halfLength } = window.__mersin.car.model;
  return { ...data, halfLength };
});
const standing = () => session.game.page.evaluate(() => window.__mersin.streetCars.standing.map((left) => ({ ...left })));
/** Puts the player on the driver's side of a vehicle in the traffic, which then waits. */
const stopTraffic = (kind) => session.game.page.evaluate(async (wanted) => {
  const { traffic, player } = window.__mersin;
  const index = traffic.getColliders().findIndex(({ minZ, maxZ }) => (wanted === 'bus') === maxZ - minZ > 11);
  const beside = () => {
    const { x, y, z, yaw } = traffic.positions[index];
    const { minX, maxX } = traffic.getColliders()[index];
    const side = (maxX - minX) / 2 + 0.7;
    player.placeAt(x + Math.cos(yaw) * side, y, z - Math.sin(yaw) * side, yaw);
  };
  // Somebody has to be in the way until it stands
  for (let i = 0; i < 240 && (i < 5 || traffic.positions[index].speed > 0.5); i++) {
    const { x, y, z, yaw } = traffic.positions[index];
    const { minZ, maxZ } = traffic.getColliders()[index];
    const ahead = (maxZ - minZ) / 2 + 3;
    player.placeAt(x + Math.sin(yaw) * ahead, y, z + Math.cos(yaw) * ahead, yaw);
    window.__step(1, 1000 / 60);
  }
  beside();
  window.__step(1, 1000 / 60);
  return { index, ...traffic.positions[index] };
}, kind);

describe('stealing', () => {
  it('takes a parked car off the kerb and drives away in it', async () => {
    const { game } = session;
    await session.play();
    const before = (await game.state()).car;
    const parked = await game.page.evaluate(() => {
      const { world, player } = window.__mersin;
      const box = world.colliders.find((candidate) => candidate.parked?.data.body && candidate.label === 'park etmiş araba');
      const [x, z] = [(box.minX + box.maxX) / 2, (box.minZ + box.maxZ) / 2];
      const [yaw, side] = [box.rotY + box.parked.turn, (box.maxX - box.minX) / 2 + 0.8];
      player.placeAt(x + Math.cos(yaw) * side, 0, z - Math.sin(yaw) * side, 0);
      return { x, z, plate: box.parked.data.plate };
    });
    await game.step(0.1);
    expect(await game.isShown('prompt')).toBe(true);
    expect(await game.role('prompt-text').textContent()).toBe('Steal Car');
    await game.tap('KeyE');
    expect(await game.isShown('speed-panel')).toBe(true);
    expect((await model()).plate).toBe(parked.plate);
    expect(distance((await game.state()).car, parked)).toBeLessThan(0.5);
    // The own car waits where it was
    const [own] = await standing();
    expect(distance(own, before)).toBeLessThan(0.1);
    expect(own.own).toBe(true);

    // Out again next to it: this one now belongs to the player
    await game.tap('KeyE');
    await game.step(0.1);
    expect(await game.role('prompt-text').textContent()).toBe('Enter Car');
    await game.tap('KeyR');
    expect((await model()).plate).toBe('33 MRS 33');
    expect(await standing()).toEqual([]);
    expect(distance((await game.state()).car, views.spawn.car)).toBeLessThan(0.1);
  });

  it.each(['car', 'bus'])('pulls the driver out of a %s in the traffic', async (kind) => {
    const { game } = session;
    await session.play();
    const target = await stopTraffic(kind);
    expect(target.speed).toBeLessThan(1);
    expect(await game.role('prompt-text').textContent()).toBe('Steal Car');
    await game.tap('KeyE');
    const { halfLength, plate } = await model();
    expect(halfLength > 5).toBe(kind === 'bus');
    expect(plate).not.toBe('33 MRS 33');
    expect(await game.page.evaluate(() => window.__mersin.streetCars.people(0).length)).toBe(1);
    expect(await game.page.evaluate(() => window.__mersin.speech.visible)).toBeGreaterThan(0);
    await game.hold(['KeyW'], 2.5);
    const { car } = await game.state();
    expect(distance(car, target)).toBeGreaterThan(4);
    expect(Number(await game.role('speed').textContent())).toBeGreaterThan(5);
  });

  it('works with the police car, the fire engine and the buses that stand around', async () => {
    const { game } = session;
    await session.play();
    for (const vehicle of ['policeCar', 'fireTruck', 'bus', 'ambulance', 'garbageTruck', 'minivan']) {
      const found = await game.page.evaluate((wanted) => {
        const { world, player } = window.__mersin;
        const box = world.colliders.find(({ parked }) => parked?.data.vehicle === wanted);
        if (!box) return false;
        player.placeAt((box.minX + box.maxX) / 2, 0, (box.minZ + box.maxZ) / 2, 0);
        window.__step(1, 1);
        return true;
      }, vehicle);
      expect(found, vehicle).toBe(true);
      await game.tap('KeyE');
      expect((await model()).vehicle).toBe(vehicle);
      await game.tap('KeyE');
      expect(await game.isShown('speed-panel'), vehicle).toBe(false);
    }
  });
});
