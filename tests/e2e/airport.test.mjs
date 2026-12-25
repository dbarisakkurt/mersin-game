/** The kerb and the car park of the airport. */
import { expect, it } from 'vitest';
import { landmarkPosition } from '../../src/world/layout.ts';
import { toWorld } from '../../src/world/plots.ts';
import { usePlayer } from './support/player.mjs';

const session = usePlayer();
const airport = landmarkPosition('airport');
const spot = (x, z) => {
  const at = toWorld(airport, x, z);
  return [at.x, at.z];
};
const startDriving = async () => {
  await session.play();
  await session.walkToCar();
  await session.game.tap('KeyE');
};

it('stops a car at the bollards in front of the terminal', async () => {
  const { game } = session;
  await startDriving();
  // Between two bollards and right at one
  for (const x of [10, 10.8]) {
    const [px, pz] = spot(x, 36);
    await game.page.evaluate(([cx, cz, yaw]) => {
      const { car, traffic } = window.__mersin;
      traffic.update = () => undefined;
      traffic.getColliders = () => [];
      car.position.set(cx, 0, cz);
      car.yaw = yaw;
      car.speed = 0;
    }, [px, pz, airport.rotY + Math.PI]);
    await game.hold(['KeyW'], 3);
    const { car } = await game.state();
    expect(car.z - airport.z, `at ${x}`).toBeGreaterThan(25);
    expect(car.z - airport.z, `at ${x}`).toBeLessThan(33);
  }
});

it('leads from the highway through both barriers of the car park and back', async () => {
  const { game } = session;
  await startDriving();
  const angles = () => game.page.evaluate((left) => {
    const found = [];
    // The wholesale market has barriers too
    window.__mersin.scene.traverse((object) => object.name === 'parking-gate-arm' && object.matrixWorld.elements[12] > left && found.push(Math.abs(object.rotation.x)));
    return found;
  }, airport.x - 300);
  expect(await angles()).toEqual([0, 0]);
  const inside = await session.drive([spot(-96, 122), spot(-96, 92), spot(-90, 80), spot(-78, 78), spot(-60, 78), spot(-20, 78)]);
  expect(inside, `stopped at ${inside.at}`).toMatchObject({ reached: inside.of });
  const out = await session.drive([spot(0, 78), spot(40, 78), spot(66, 78), spot(84, 78), spot(94, 86), spot(96, 122)]);
  expect(out, `stopped at ${out.at}`).toMatchObject({ reached: out.of });
  await game.step(2);
  expect(await angles()).toEqual([0, 0]);
});

it('lets a car through the barriers of the wholesale market, in and out', async () => {
  const { game } = session;
  await startDriving();
  const market = { x: 1600, z: -1642, rotY: (-67 * Math.PI) / 180 };
  const at = (x, z) => {
    const point = toWorld(market, x, z);
    return [point.x, point.z];
  };
  // A utility pole stands at the kerb 96 m out
  const inside = await session.drive([at(7.7, 90), at(7.7, 72), at(7.7, 60), at(4, 45)]);
  expect(inside, `stopped at ${inside.at}`).toMatchObject({ reached: inside.of });
  const out = await session.drive([at(-5, 50), at(-7.7, 58), at(-7.7, 66), at(-7.7, 90)]);
  expect(out, `stopped at ${out.at}`).toMatchObject({ reached: out.of });
  expect(game.problems).toEqual([]);
});
