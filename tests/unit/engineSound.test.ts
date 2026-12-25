/** Gearbox and recordings behind the sound of the player's car. */
import { describe, expect, it } from 'vitest';
import { blend, engineAt, renderEngine } from '../../src/systems/engineSound';

describe('engine sound', () => {
  it('shifts up while accelerating, drops the revs each time and comes back to idle', () => {
    let state = engineAt(0, 1, 0);
    let shifts = 0;
    for (let speed = 0; speed <= 110; speed += 0.5) {
      const next = engineAt(speed, 1, state.gear);
      expect(next.gear).toBeGreaterThanOrEqual(state.gear);
      expect(next.rpm).toBeLessThan(4600);
      if (next.gear > state.gear) {
        shifts++;
        expect(next.rpm).toBeLessThan(state.rpm);
      }
      state = next;
    }
    expect(shifts).toBeGreaterThanOrEqual(3);
    for (let speed = 110; speed >= 0; speed -= 0.5) state = engineAt(speed, 0, state.gear);
    expect(state).toEqual({ gear: 0, rpm: 820 });
  });

  it('keeps its gear at a steady speed', () => {
    for (const throttle of [0, 0.5, 1]) {
      for (let speed = 0; speed < 120; speed += 1) {
        for (const from of [0, 4]) {
          const { gear } = engineAt(speed, throttle, from);
          expect(engineAt(speed, throttle, gear).gear).toBe(gear);
        }
      }
    }
  });

  it('blends neighbouring recordings at an even loudness', () => {
    for (let rpm = 700; rpm < 5200; rpm += 50) {
      expect(blend(rpm).reduce((sum, level) => sum + level ** 2, 0)).toBeCloseTo(1, 5);
    }
  });

  it('records loops that neither clip nor click where they start again', () => {
    for (const rpm of [820, 3900]) {
      const loop = renderEngine(rpm, 24000);
      let loudest = 0;
      let step = 0;
      for (let i = 1; i < loop.length; i++) {
        loudest = Math.max(loudest, Math.abs(loop[i]));
        step = Math.max(step, Math.abs(loop[i] - loop[i - 1]));
      }
      expect(loudest).toBeGreaterThan(0.2);
      expect(loudest).toBeLessThan(1);
      expect(Math.abs(loop[0] - loop[loop.length - 1])).toBeLessThanOrEqual(step);
    }
  });
});
