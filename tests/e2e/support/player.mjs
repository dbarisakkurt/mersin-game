import { afterEach, beforeEach, expect } from 'vitest';
import { openGame } from './game.mjs';

export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** A fresh game per test; a test fails if the browser reported any error. */
export function usePlayer() {
  const session = {
    game: undefined,
    /** Starts a new game; `start` is the name of another starting point. */
    play: async (start) => {
      const { game } = session;
      await game.role('menu-new-game').click();
      await game.role('character-next').click();
      if (start) await game.role('start-point').getByLabel(start).check({ force: true });
      await game.role('play').click();
      // Away from the minimap, which lights up under the pointer
      await game.page.mouse.move(480, 340);
      await session.game.step(0.5);
    },
    /** The car waits south-east of the player; the camera faces north. */
    walkToCar: async () => {
      for (let i = 0; i < 20 && !(await session.game.isShown('prompt')); i++) {
        await session.game.hold(['KeyS', 'KeyD'], 0.25);
      }
    },
    /** E: into the car next to the player, which takes a moment, or out of it. */
    useCar: async () => {
      await session.game.tap('KeyE');
      await session.game.step(2);
    },
    /** Puts the car on the first of some [x, z] points and steers it along the others, without other traffic. */
    drive: (route) => session.game.page.evaluate((points) => {
      const { car, traffic } = window.__mersin;
      // Other traffic would make the run depend on luck
      traffic.update = () => undefined;
      traffic.getColliders = () => [];
      car.position.set(points[0][0], 0, points[0][1]);
      car.yaw = Math.atan2(points[1][0] - points[0][0], points[1][1] - points[0][1]);
      car.speed = 0;
      const held = new Set();
      const hold = (code, down) => {
        if (held.has(code) === down) return;
        if (down) held.add(code);
        else held.delete(code);
        window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true }));
      };
      let next = 1;
      let frames = 0;
      let since = 0;
      let lowest = 0;
      while (next < points.length && since < 600) {
        const [x, z] = points[next];
        const dx = x - car.position.x;
        const dz = z - car.position.z;
        if (Math.hypot(dx, dz) < 9) {
          next++;
          since = 0;
          continue;
        }
        const off = Math.atan2(dx, dz) - car.yaw;
        const turn = Math.atan2(Math.sin(off), Math.cos(off));
        hold('KeyA', turn > 0.04);
        hold('KeyD', turn < -0.04);
        // Looks ahead, and brakes before a bend like anybody else
        let pace = 24;
        for (let k = next, way = Math.hypot(dx, dz), heading = Math.atan2(dx, dz); k + 1 < points.length && way < 60; k++) {
          const leg = [points[k + 1][0] - points[k][0], points[k + 1][1] - points[k][1]];
          const bend = Math.atan2(leg[0], leg[1]) - heading;
          const sharp = Math.abs(Math.atan2(Math.sin(bend), Math.cos(bend)));
          if (sharp > 0.2) pace = Math.min(pace, Math.sqrt((sharp > 0.7 ? 6 : 10) ** 2 + 2 * 5 * Math.max(0, way - 9)));
          way += Math.hypot(...leg);
          heading = Math.atan2(leg[0], leg[1]);
        }
        if (Math.abs(turn) > 0.25) pace = Math.min(pace, 8);
        hold('KeyW', car.speed < pace);
        hold('KeyS', car.speed > pace + 1.5);
        window.__step(3, 1000 / 60);
        frames += 3;
        since += 3;
        lowest = Math.min(lowest, car.position.y);
      }
      for (const code of [...held]) hold(code, false);
      return { reached: next, of: points.length, at: [car.position.x, car.position.z], minutes: frames / 3600, y: car.position.y, lowest };
    }, route),
  };
  beforeEach(async () => {
    session.game = await openGame({ viewport: { width: 960, height: 540 } });
    await session.game.step(0.1);
  });
  afterEach(async () => {
    const { game } = session;
    session.game = undefined;
    await game?.close();
    expect(game?.problems ?? []).toEqual([]);
  });
  return session;
}
