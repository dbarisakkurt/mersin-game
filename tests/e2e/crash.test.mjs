/** Driving and crashing in the running game. */
import { describe, expect, it } from 'vitest';
import { roadById } from '../../src/world/roadNetwork.ts';
import { laneOffsets } from '../../src/world/layout.ts';
import { distance, usePlayer } from './support/player.mjs';

const session = usePlayer();
/** In the car on a straight boulevard without traffic. */
const begin = async (speed) => {
  const { game } = session;
  await session.play();
  await session.walkToCar();
  await game.tap('KeyE');
  const road = roadById('gmk');
  const spot = road.path.beside(600, laneOffsets(road)[1]);
  await game.page.evaluate(({ x, z, dx, dz, pace }) => {
    const { car, traffic } = window.__mersin;
    traffic.update = () => undefined;
    traffic.getColliders = () => [];
    car.position.set(x, 0, z);
    car.yaw = Math.atan2(dx, dz);
    car.speed = pace;
  }, { ...spot, pace: speed });
  return { x: spot.x, z: spot.z, dx: spot.dx, dz: spot.dz };
};
const read = () => session.game.page.evaluate(() => {
  const { car, camera } = window.__mersin;
  return { speed: car.speed, yaw: car.yaw, damage: car.damage, skid: car.skid, laid: car.skidMarks.laid, effects: car.effects.counts, tilt: camera.rotation.z };
});

describe('driving', () => {
  it('builds up speed through the gears and needs a while to stop', async () => {
    const { game } = session;
    const start = await begin(0);
    const gears = [];
    for (let i = 0; i < 5; i++) {
      await game.hold(['KeyW'], 0.8);
      gears.push(Number(await game.role('gear').textContent()));
    }
    expect(gears).toEqual([...gears].sort());
    expect(gears.at(-1)).toBeGreaterThan(gears[0]);
    const kmh = Number(await game.role('speed').textContent());
    expect(kmh).toBeGreaterThan(55);
    expect(kmh).toBeLessThan(110);
    const fast = (await game.state()).car;
    await game.hold(['KeyS'], 1);
    expect((await read()).speed).toBeGreaterThan(5);
    expect(distance((await game.state()).car, fast)).toBeGreaterThan(8);
    expect(distance(fast, start)).toBeGreaterThan(25);
  });

  it('slides and leaves rubber on the road with the handbrake', async () => {
    const { game } = session;
    await begin(17);
    const before = await read();
    await game.hold(['Space', 'KeyD'], 0.9);
    const after = await read();
    expect(Math.abs(after.yaw - before.yaw)).toBeGreaterThan(0.6);
    expect(after.laid).toBeGreaterThan(before.laid + 15);
    // The speedometer goes on while the car slides sideways
    expect(Number(await game.role('speed').textContent())).toBeGreaterThan(10);
  });
});

describe('crashes', () => {
  it('dents the car, shakes the camera and throws splinters', async () => {
    const { game } = session;
    const { dx, dz } = await begin(26);
    await game.page.evaluate(([x, z]) => {
      const { car, world } = window.__mersin;
      const at = { x: car.position.x + x * 14, z: car.position.z + z * 14 };
      world.colliders.push({ minX: at.x - 3, maxX: at.x + 3, minZ: at.z - 3, maxZ: at.z + 3, label: 'test wall' });
    }, [dx, dz]);
    await game.hold(['KeyW'], 0.6);
    const { damage, effects, speed } = await read();
    expect(damage).toBeGreaterThan(0.6);
    expect(effects.splinters).toBeGreaterThan(15);
    expect(speed).toBeLessThan(2);
    await game.tap('KeyR');
    expect((await read()).damage).toBe(0);
  });

  it('is heard, with a different recording for a bump and a wreck', async () => {
    const { game } = session;
    await begin(0);
    // As text, because the test runner rewrites every import it can see
    const module = await game.page.evaluateHandle("import('/src/systems/crashSound.ts')");
    const lengths = await game.page.evaluate(async ({ CrashSound }) => {
      const context = new OfflineAudioContext(2, 48000 * 3, 48000);
      const sound = new CrashSound(context, context.destination);
      const played = [];
      const create = context.createBufferSource.bind(context);
      context.createBufferSource = () => {
        const source = create();
        const start = source.start.bind(source);
        source.start = (...args) => {
          played.push(source.buffer.duration);
          start(...args);
        };
        return source;
      };
      sound.play(0.1);
      sound.play(1, 0.5);
      const heard = await context.startRendering();
      return { played, loudest: heard.getChannelData(0).reduce((most, value) => Math.max(most, Math.abs(value)), 0) };
    }, module);
    expect(lengths.played[1]).toBeGreaterThan(lengths.played[0] * 2);
    expect(lengths.loudest).toBeGreaterThan(0.2);
  });
});
