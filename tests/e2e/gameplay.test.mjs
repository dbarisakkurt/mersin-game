/** Moves through the city the way a player does. */
import { describe, expect, it } from 'vitest';
import views from '../../src/data/city/views.json';
import { laneOffsets } from '../../src/world/layout.ts';
import { COAST, roadById, ROUNDABOUTS } from '../../src/world/roadNetwork.ts';
import { UNDERPASSES } from '../../src/world/underpass.ts';
import { VENDORS } from '../../src/world/vendors.ts';
import { expectToMatchBaseline } from './support/baseline.mjs';
import { distance, usePlayer } from './support/player.mjs';

const { spawn } = views;
const session = usePlayer();

describe('on foot', () => {
  it('walks, runs faster with Shift, and jumps', async () => {
    const { game } = session;
    await session.play();
    const start = (await game.state()).player;
    await game.hold(['KeyA'], 1);
    const walked = (await game.state()).player;
    expect(walked.x).toBeLessThan(start.x - 1);
    await game.hold(['KeyA', 'ShiftLeft'], 1);
    const ran = (await game.state()).player;
    expect(distance(ran, walked)).toBeGreaterThan(distance(walked, start) * 1.3);
    await game.hold(['Space'], 0.2);
    expect((await game.state()).player.y).toBeGreaterThan(ran.y + 0.2);
  });

  it('returns to the spawn point with R', async () => {
    const { game } = session;
    await session.play();
    await game.hold(['KeyA'], 2);
    expect(distance((await game.state()).player, spawn.player)).toBeGreaterThan(2);
    await game.tap('KeyR');
    expect(distance((await game.state()).player, spawn.player)).toBeLessThan(0.1);
  });
});

describe('driving', () => {
  it('enters the car, drives, and gets out again', async () => {
    const { game } = session;
    await session.play();
    expect(await game.isShown('prompt')).toBe(false);
    await session.walkToCar();
    expect(await game.isShown('prompt')).toBe(true);

    await game.tap('KeyE');
    expect(await game.isShown('speed-panel')).toBe(true);
    expect(await game.isShown('prompt')).toBe(false);
    expect(await game.role('controls').textContent()).toContain('Drive');

    const start = (await game.state()).car;
    await game.hold(['KeyW'], 1.5);
    const driven = (await game.state()).car;
    expect(driven.x).toBeLessThan(start.x - 3);
    expect(Number(await game.role('speed').textContent())).toBeGreaterThan(5);
    await expectToMatchBaseline(game.page, 'ui-driving');

    await game.hold(['Space'], 4);
    await game.tap('KeyE');
    await game.step(0.1);
    expect(await game.isShown('speed-panel')).toBe(false);
    const parked = await game.state();
    expect(distance(parked.player, parked.car)).toBeLessThan(5);
  });

  it('drives along GMK Bulvarı, over the merge and on to the airport', async () => {
    const { game } = session;
    await session.play();
    await session.walkToCar();
    await game.tap('KeyE');
    // Middle lane of GMK before the merge, a few metres of İnönü, then the airport road
    const merge = roadById('inonu').path.project(...roadById('gmk').path.points.at(-1)).s;
    const starts = { gmk: Number(process.env.DRIVE_FROM ?? roadById('gmk').path.length - 350), inonu: merge + 20, havalimani: 0 };
    const route = Object.entries(starts).flatMap(([id, from]) => {
      const road = roadById(id);
      const lane = laneOffsets(road)[1];
      const points = [];
      for (let s = from; s < road.path.length - (id === 'inonu' ? 0 : 40); s += 12) {
        const { x, z } = road.path.beside(s, lane);
        points.push([x, z]);
      }
      return points;
    });
    const result = await session.drive(route);
    expect(result, `stopped at ${result.at}`).toMatchObject({ reached: result.of });
    expect(await game.role('zone').textContent()).toBe('Çukurova Havalimanı Yolu');
  });

  it('drives under GMK Bulvarı, over it, and round the Abide roundabout', async () => {
    await session.play();
    await session.walkToCar();
    await session.game.tap('KeyE');
    const [tulumba] = UNDERPASSES;
    const along = (road, from, to, lane) => {
      const points = [];
      for (let s = from; s <= to; s += 8) {
        const { x, z } = road.path.beside(s, lane);
        points.push([x, z]);
      }
      return points;
    };
    const { under, over, sUnder, sOver, reach, depth } = tulumba;
    const below = await session.drive(along(under, sUnder - reach - 15, sUnder + reach + 15, laneOffsets(under)[0]));
    expect(below, `stopped at ${below.at}`).toMatchObject({ reached: below.of });
    expect(below.lowest).toBeCloseTo(-depth, 1);
    expect(below.y).toBeCloseTo(0, 1);

    const above = await session.drive(along(over, sOver - 50, sOver + 50, laneOffsets(over)[1]));
    expect(above, `stopped at ${above.at}`).toMatchObject({ reached: above.of });
    expect(above.lowest).toBeCloseTo(0, 1);

    const [abide] = ROUNDABOUTS;
    const round = await session.drive(along({ path: abide.ring }, 0, abide.ring.length, 0));
    expect(round, `stopped at ${round.at}`).toMatchObject({ reached: round.of });
  });
});

describe('the sea', () => {
  it('kills whoever drives into it and starts the game again', async () => {
    const { game } = session;
    await session.play();
    await session.walkToCar();
    await game.tap('KeyE');
    expect(await game.isShown('death')).toBe(false);
    const wet = COAST.beside(2500, 6);
    await game.page.evaluate(({ x, z }) => window.__mersin.car.position.set(x, 0, z), wet);
    await game.step(0.2);
    expect(await game.isShown('death')).toBe(true);
    expect(await game.role('death').textContent()).toContain('YOU ARE DEAD');
    await game.step(4);
    expect(await game.isShown('death')).toBe(false);
    const { player, car } = await game.state();
    expect(distance(player, spawn.player)).toBeLessThan(0.1);
    expect(distance(car, spawn.car)).toBeLessThan(0.1);
  });
});

describe('street life', () => {
  it('lets a street seller speak to someone who walks up', async () => {
    const { game } = session;
    await session.play();
    const cart = VENDORS.find(({ topic }) => topic === 'simit');
    await game.page.evaluate(({ x, z }) => window.__mersin.player.position.set(x + 3, 0, z + 1), cart);
    let seen = 0;
    for (let i = 0; i < 12 && seen === 0; i++) {
      await game.step(1);
      seen = await game.page.evaluate(() => window.__mersin.speech.visible);
    }
    expect(seen).toBeGreaterThan(0);
  });
});
