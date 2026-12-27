/** Driving below GMK Bulvarı: what the camera sees from inside the trench. */
import { expect, it } from 'vitest';
import { laneOffsets } from '../../src/world/layout.ts';
import { laneHeight, UNDERPASSES } from '../../src/world/underpass.ts';
import { usePlayer } from './support/player.mjs';

const session = usePlayer();

it('never shows the sea or the river through the ground', async () => {
  const { game } = session;
  await session.play();
  await session.walkToCar();
  await session.useCar();
  const [{ under, sUnder, reach }] = UNDERPASSES;
  const lane = laneOffsets(under)[0];
  // Both ways: north on the left of the road, south on the right
  const spots = [-1, 1].flatMap((way) => {
    const found = [];
    for (let s = -reach - 6; s <= reach + 10; s += 4) {
      const { x, z, dx, dz } = under.path.beside(sUnder + way * s, way * lane);
      found.push({ x, z, y: laneHeight(under, sUnder + way * s, way * lane), yaw: Math.atan2(way * dx, way * dz) });
    }
    return found;
  });
  const { wet, lowest } = await game.page.evaluate((places) => {
    const { scene, camera, renderer, car, traffic } = window.__mersin;
    traffic.update = () => undefined;
    traffic.getColliders = () => [];
    const water = ['sea', 'muftu-river-water'].map((name) => scene.getObjectByName(name));
    const gl = renderer.getContext();
    const [width, height] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
    const picture = (visible) => {
      for (const mesh of water) mesh.visible = visible;
      renderer.render(scene, camera);
      const pixels = new Uint8Array(width * height * 4);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      return pixels;
    };
    let deepest = 0;
    const found = places.flatMap(({ x, y, z, yaw }) => {
      car.position.set(x, y, z);
      car.yaw = yaw;
      car.speed = 5;
      window.__step(8, 1000 / 60);
      deepest = Math.min(deepest, camera.position.y);
      const [withWater, without] = [picture(true), picture(false)];
      for (const mesh of water) mesh.visible = true;
      // Higher up the real sea is in view, far away behind the city
      if (camera.position.y > 0.55) return [];
      let changed = 0;
      for (let i = 0; i < withWater.length; i += 4) {
        if (Math.abs(withWater[i] - without[i]) + Math.abs(withWater[i + 1] - without[i + 1]) + Math.abs(withWater[i + 2] - without[i + 2]) > 12) changed++;
      }
      return changed > 0 ? [`${changed} pixels at ${x.toFixed(0)}, ${z.toFixed(0)}, camera at ${camera.position.y.toFixed(2)}`] : [];
    });
    return { wet: found, lowest: deepest };
  }, spots);
  expect(wet).toEqual([]);
  expect(lowest).toBeLessThan(-1);
}, 60_000);

/**
 * Drives through the trench and looks at every picture twice, the second time from a millimetre further
 * on. Both have to be the same; surfaces that fight for a pixel, or an opening that is cut away by
 * rounding, change a lot of them.
 */
it.each([['north', 1], ['south', -1]])('does not flicker on the way down, below the bridge and up again, driving %s', async (_name, way) => {
  const { game } = session;
  await session.play();
  await session.walkToCar();
  await session.useCar();
  const [{ under, sUnder, reach }] = UNDERPASSES;
  const lane = way * laneOffsets(under)[0];
  const { x, z, dx, dz } = under.path.beside(sUnder - way * (reach + 12), lane);
  const { worst, jump, seen, lowest } = await game.page.evaluate(({ from, yaw, frames }) => {
    const { scene, camera, renderer, car, traffic } = window.__mersin;
    traffic.update = () => undefined;
    traffic.getColliders = () => [];
    const put = () => {
      car.position.set(from.x, 0, from.z);
      car.yaw = yaw;
      car.speed = 0;
    };
    for (let i = 0; i < 60; i++) {
      put();
      window.__step(1, 1000 / 60);
    }
    const gl = renderer.getContext();
    const [width, height] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
    const picture = () => {
      renderer.render(scene, camera);
      const pixels = new Uint8Array(width * height * 4);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      return pixels;
    };
    const result = { worst: 0, jump: 0, seen: 0, lowest: 0 };
    let last = camera.position.y;
    for (let i = 0; i < frames; i++) {
      car.speed = 14;
      window.__step(1, 1000 / 60);
      const { y } = camera.position;
      if (i > 30) result.jump = Math.max(result.jump, Math.abs(y - last));
      last = y;
      result.lowest = Math.min(result.lowest, y);
      // Every picture while the camera passes the level of the street, and some of the others
      if ((y < -0.1 || y > 1.5) && i % 24 > 0) continue;
      const [one, two] = [picture(), (camera.position.y += 0.0015, picture())];
      camera.position.y = y;
      let changed = 0;
      for (let k = 0; k < one.length; k += 4) if (Math.abs(one[k] - two[k]) + Math.abs(one[k + 1] - two[k + 1]) + Math.abs(one[k + 2] - two[k + 2]) > 60) changed++;
      result.worst = Math.max(result.worst, changed / (width * height));
      result.seen++;
    }
    return result;
  }, { from: { x, z }, yaw: Math.atan2(way * dx, way * dz), frames: Math.round(((reach * 2 + 30) / 14) * 60) });
  expect(seen).toBeGreaterThan(80);
  expect(lowest).toBeLessThan(-1);
  expect(worst, 'share of the picture that flashes').toBeLessThan(0.02);
  expect(jump, 'metres the camera jumps in one frame').toBeLessThan(0.12);
}, 60_000);
