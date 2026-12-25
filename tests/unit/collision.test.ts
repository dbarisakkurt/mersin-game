import { describe, expect, it } from 'vitest';
import { circlesTouch, ColliderGrid, isCircleClear, resolveCircleCollisions, touchesCollider } from '../../src/systems/collision';
import type { BoxCollider } from '../../src/types';

const bounds = { minX: -1000, maxX: 1000, minZ: -1000, maxZ: 1000 };

describe('circle contact checks', () => {
  it('detects touching circles and rejects separated circles', () => {
    expect(circlesTouch(0, 0, 1, 2, 0, 1)).toBe(true);
    expect(circlesTouch(0, 0, 1, 2.01, 0, 1)).toBe(false);
  });

  it('handles contact in any direction', () => {
    expect(circlesTouch(0, 0, 0.5, 0, 1.5, 1)).toBe(true);
    expect(circlesTouch(0, 0, 0.5, 1.51, 0, 1)).toBe(false);
  });
});

describe('turned boxes', () => {
  // A 20 × 2 m wall whose long side runs from south-west to north-east
  const wall: BoxCollider = { minX: -10, maxX: 10, minZ: -1, maxZ: 1, rotY: Math.PI / 4 };

  it('touches along the turned shape, not along its unturned one', () => {
    expect(touchesCollider(wall, 6, -6)).toBe(true);
    expect(touchesCollider(wall, 6, 6)).toBe(false);
    expect(touchesCollider(wall, 9, 0)).toBe(false);
  });

  it('pushes a circle straight off the slanted face', () => {
    const { x, z, hit, normalX, normalZ } = resolveCircleCollisions(0.9, 0.9, 0.5, [wall], bounds);
    expect(hit).toBe(true);
    expect(normalX).toBeCloseTo(Math.SQRT1_2);
    expect(normalZ).toBeCloseTo(Math.SQRT1_2);
    expect(Math.hypot(x, z)).toBeCloseTo(1.5);
  });

  it('pushes a circle out even from inside', () => {
    const { x, z } = resolveCircleCollisions(0.1, 0.1, 0.5, [wall], bounds);
    expect(isCircleClear(x, z, 0.49, [wall], bounds)).toBe(true);
  });
});

describe('collider grid', () => {
  it('finds everything a full search finds, including late additions', () => {
    const boxes: BoxCollider[] = Array.from({ length: 300 }, (_, i) => {
      const x = ((i * 137) % 800) - 400;
      const z = ((i * 71) % 600) - 300;
      return { minX: x, maxX: x + 5 + (i % 60), minZ: z, maxZ: z + 4, rotY: i * 0.3 };
    });
    const grid = new ColliderGrid(boxes);
    const check = (): void => {
      for (let i = 0; i < 200; i++) {
        const x = ((i * 53) % 900) - 450;
        const z = ((i * 29) % 700) - 350;
        const near = grid.near(x, z, 2);
        expect(new Set(near).size).toBe(near.length);
        for (const box of boxes) if (touchesCollider(box, x, z, 2)) expect(near).toContain(box);
      }
    };
    check();
    boxes.push({ minX: -5, maxX: 5, minZ: -5, maxZ: 5, label: 'late' });
    expect(grid.near(0, 0, 1).map(({ label }) => label)).toContain('late');
    check();
  });
});
