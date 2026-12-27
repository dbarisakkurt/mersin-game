/** The gate of a housing estate on Hüseyin Okan Merzeci Bulvarı. */
import { describe, expect, it } from 'vitest';
import sites from '../../src/data/city/sites.json';
import { usePlayer } from './support/player.mjs';

const { x, z, rotDeg, gate } = sites.places.find(({ id }) => id === 'portakalCicegiSitesi');
const turn = (rotDeg * Math.PI) / 180;
const gateX = (gate[0] + gate[2]) / 2;
/** World position on the drive, `along` metres in front of the middle of the estate. */
const onDrive = (along) => [x + gateX * Math.cos(turn) + along * Math.sin(turn), z - gateX * Math.sin(turn) + along * Math.cos(turn)];

describe('housing estate', () => {
  const session = usePlayer();

  it('lifts its barrier for a car that drives in', async () => {
    const { game } = session;
    /** Angle of the arm that is closest to the gate. */
    const arm = () => game.page.evaluate(([gx, gz]) => {
      let best = { distance: Infinity, angle: 0 };
      window.__mersin.scene.traverse((object) => {
        if (object.name !== 'parking-gate-arm') return;
        const [ax, , az] = object.matrixWorld.elements.slice(12, 15);
        const distance = Math.hypot(ax - gx, az - gz);
        if (distance < best.distance) best = { distance, angle: -object.rotation.x };
      });
      return best;
    }, onDrive(14.6));
    await session.play();
    const closed = await arm();
    expect(closed.distance).toBeLessThan(5);
    expect(closed.angle).toBeCloseTo(0);
    await session.walkToCar();
    await session.useCar();
    await game.step(0.5);
    const { reached, of } = await session.drive([onDrive(29), onDrive(1)]);
    expect(reached).toBe(of);
    expect((await arm()).angle).toBeGreaterThan(1);
  });
});
