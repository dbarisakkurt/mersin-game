/** The football pitch of İçel Anadolu Lisesi: closed to cars, open to people, and somebody there talks. */
import { expect, it } from 'vitest';
import { sites } from '../../src/data/city/index.ts';
import { PITCH } from '../../src/world/items/icelLisesiGrounds.ts';
import { toLocal, toWorld } from '../../src/world/plots.ts';
import { usePlayer } from './support/player.mjs';

const session = usePlayer();
const school = sites.find(({ type }) => type === 'icelLisesi');
const at = { x: school.x, z: school.z, rotY: (school.rotDeg * Math.PI) / 180 };
/** Middle of the gate, which opens towards +X. */
const GATE = PITCH.x + 14;
/** Heading from the path into the pitch. */
const inwards = at.rotY - Math.PI / 2;

it.each([6, 20, 45])('keeps out a car that comes to the gate at %i m/s', async (speed) => {
  const { game } = session;
  await session.play();
  await session.walkToCar();
  await session.useCar();
  for (const aside of [0, 1]) {
    const from = toWorld(at, GATE + 5, PITCH.z + aside);
    await game.page.evaluate(({ x, z, yaw, speed: v }) => {
      const { car } = window.__mersin;
      car.position.set(x, 0, z);
      car.yaw = yaw;
      car.speed = v;
    }, { ...from, yaw: inwards, speed });
    let nearest = Infinity;
    for (let i = 0; i < 20; i++) {
      await game.hold(['KeyW'], 0.1);
      const { car } = await game.state();
      nearest = Math.min(nearest, toLocal(at, car.x, car.z).x);
    }
    expect(nearest).toBeGreaterThan(GATE);
    // It did get there
    expect(nearest).toBeLessThan(GATE + 4);
  }
});

it('lets the player walk in, where a student has something to say', async () => {
  const { game } = session;
  await session.play();
  const start = toWorld(at, GATE + 2, PITCH.z);
  await game.page.evaluate(({ x, z }) => window.__mersin.player.position.set(x, 0, z), start);
  // Try every direction; the camera decides which key leads into the pitch
  let inside = Infinity;
  for (const key of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) {
    for (const second of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) {
      await game.page.evaluate(({ x, z }) => window.__mersin.player.position.set(x, 0, z), start);
      await game.hold([...new Set([key, second])], 1.6);
      const { player } = await game.state();
      inside = Math.min(inside, toLocal(at, player.x, player.z).x);
    }
  }
  expect(inside).toBeLessThan(GATE - 1);

  await game.page.evaluate(({ x, z }) => window.__mersin.player.position.set(x, 0, z), toWorld(at, PITCH.x + 5, PITCH.z));
  let seen = 0;
  for (let i = 0; i < 12 && seen === 0; i++) {
    await game.step(1);
    seen = await game.page.evaluate(() => window.__mersin.speech.visible);
  }
  expect(seen).toBeGreaterThan(0);
  if (process.env.SHOT) await game.page.screenshot({ path: process.env.SHOT });
});
