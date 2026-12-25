/** Climbs the footbridge on GMK Bulvarı and drives below it. */
import { describe, expect, it } from 'vitest';
import { laneOffsets } from '../../src/world/layout.ts';
import { DECK_HALF_WIDTH, DECK_HEIGHT, FLIGHT, OVERPASSES } from '../../src/world/overpass.ts';
import { toWorld } from '../../src/world/plots.ts';
import { roadById } from '../../src/world/roadNetwork.ts';
import { usePlayer } from './support/player.mjs';

const session = usePlayer();
const [bridge] = OVERPASSES;
const middle = (bridge.inner + bridge.outer) / 2;
const at = (x, z) => {
  const point = toWorld(bridge, x, z);
  return [point.x, point.z];
};

/** Walks through [x, z] points with the keys, the camera facing north, and notes the height at each. */
const walk = (points) => session.game.page.evaluate((route) => {
  const { player } = window.__mersin;
  player.position.set(route[0][0], 0, route[0][1]);
  const held = new Set();
  const hold = (code, down) => {
    if (held.has(code) === down) return;
    if (down) held.add(code);
    else held.delete(code);
    window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true }));
  };
  const heights = [];
  for (const [x, z] of route.slice(1)) {
    for (let frame = 0; frame < 900; frame += 2) {
      const [dx, dz] = [x - player.position.x, z - player.position.z];
      const far = Math.hypot(dx, dz);
      if (far < 0.4) {
        heights.push(player.position.y);
        break;
      }
      hold('KeyD', dx / far > 0.38);
      hold('KeyA', dx / far < -0.38);
      hold('KeyS', dz / far > 0.38);
      hold('KeyW', dz / far < -0.38);
      window.__step(2, 1000 / 60);
    }
  }
  for (const code of [...held]) hold(code, false);
  return heights;
}, points);

describe('footbridge on GMK Bulvarı', () => {
  it('takes people across, even above their own car', async () => {
    await session.play();
    await session.game.page.evaluate(([x, z]) => window.__mersin.car.position.set(x, 0, z), at(0, 6));
    const foot = DECK_HALF_WIDTH + FLIGHT + 1;
    const heights = await walk([at(foot, middle), at(0, middle), at(0, 0), at(0, -middle), at(-foot, -middle)]);
    expect(heights).toHaveLength(4);
    for (const height of heights.slice(0, 3)) expect(height).toBeCloseTo(DECK_HEIGHT, 1);
    expect(heights[3]).toBeCloseTo(0, 1);
  });

  it('leaves the lanes below free', async () => {
    await session.play();
    await session.walkToCar();
    await session.game.tap('KeyE');
    const road = roadById('gmk');
    const { s } = road.path.project(bridge.x, bridge.z);
    const points = [-40, -30, -20, -10, 0, 10, 20, 30].map((ahead) => {
      const { x, z } = road.path.beside(s + ahead, laneOffsets(road)[2]);
      return [x, z];
    });
    const drive = await session.drive(points);
    expect(drive, `stopped at ${drive.at}`).toMatchObject({ reached: drive.of });
    expect(drive.y).toBeCloseTo(0, 1);
  });
});
