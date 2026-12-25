/** Turned rectangles on the ground: building plots and footprints. No Three.js here. */
import type { Path } from './path';

export interface Plot {
  x: number;
  z: number;
  width: number;
  depth: number;
  /** Turn around the vertical axis in radians, as in Three.js: 0 faces south (+Z), a quarter turn faces east. */
  rotY: number;
}

/** World position of a point given relative to a turned object. */
export function toWorld(origin: { x: number; z: number; rotY: number }, x: number, z: number): { x: number; z: number } {
  const cos = Math.cos(origin.rotY);
  const sin = Math.sin(origin.rotY);
  return { x: origin.x + x * cos + z * sin, z: origin.z - x * sin + z * cos };
}

/** The reverse of `toWorld`. */
export function toLocal(origin: { x: number; z: number; rotY: number }, x: number, z: number): { x: number; z: number } {
  const cos = Math.cos(origin.rotY);
  const sin = Math.sin(origin.rotY);
  const dx = x - origin.x;
  const dz = z - origin.z;
  return { x: dx * cos - dz * sin, z: dx * sin + dz * cos };
}

export function plotCorners({ x, z, width, depth, rotY }: Plot): Array<{ x: number; z: number }> {
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) =>
    toWorld({ x, z, rotY }, (sx * width) / 2, (sz * depth) / 2)
  );
}

export function plotContains(plot: Plot, x: number, z: number, margin = 0): boolean {
  const local = toLocal(plot, x, z);
  return Math.abs(local.x) <= plot.width / 2 + margin && Math.abs(local.z) <= plot.depth / 2 + margin;
}

/** Distance from a point to a plot; 0 inside. */
export function plotDistance(plot: Plot, x: number, z: number): number {
  const local = toLocal(plot, x, z);
  return Math.hypot(Math.max(0, Math.abs(local.x) - plot.width / 2), Math.max(0, Math.abs(local.z) - plot.depth / 2));
}

/** Whether two plots come closer than `gap` to each other (separating axis test). */
export function plotsOverlap(a: Plot, b: Plot, gap = 0): boolean {
  const reach = Math.hypot(a.width, a.depth) / 2 + Math.hypot(b.width, b.depth) / 2 + gap;
  if (Math.hypot(a.x - b.x, a.z - b.z) >= reach) return false;
  for (const [one, other] of [[a, b], [b, a]] as const) {
    const corners = plotCorners(other).map(({ x, z }) => toLocal(one, x, z));
    for (const [axis, size] of [['x', one.width], ['z', one.depth]] as const) {
      const values = corners.map((corner) => corner[axis]);
      if (Math.min(...values) >= size / 2 + gap || Math.max(...values) <= -size / 2 - gap) return false;
    }
  }
  return true;
}

/** Shortest distance from the plot's outline to a path; 0 when the path enters the plot. */
export function plotToPath(plot: Plot, path: Path): number {
  const halfW = plot.width / 2;
  const halfD = plot.depth / 2;
  const local = path.points.map(([x, z]) => toLocal(plot, x, z));
  let best = Infinity;
  for (let i = 1; i < local.length; i++) {
    const a = local[i - 1];
    const b = local[i];
    if (Math.min(a.x, b.x) > halfW + best || Math.max(a.x, b.x) < -halfW - best) continue;
    // Clip the segment against the rectangle
    let enter = 0;
    let leave = 1;
    for (const [from, to, half] of [[a.x, b.x, halfW], [a.z, b.z, halfD]] as const) {
      const change = to - from;
      if (Math.abs(change) < 1e-9) {
        if (Math.abs(from) > half) leave = -1;
        continue;
      }
      const t1 = (-half - from) / change;
      const t2 = (half - from) / change;
      enter = Math.max(enter, Math.min(t1, t2));
      leave = Math.min(leave, Math.max(t1, t2));
    }
    if (enter <= leave) return 0;
    for (const p of [a, b]) {
      best = Math.min(best, Math.hypot(Math.max(0, Math.abs(p.x) - halfW), Math.max(0, Math.abs(p.z) - halfD)));
    }
    const lengthSq = (b.x - a.x) ** 2 + (b.z - a.z) ** 2 || 1;
    for (const [cx, cz] of [[-halfW, -halfD], [halfW, -halfD], [halfW, halfD], [-halfW, halfD]]) {
      const t = Math.max(0, Math.min(1, ((cx - a.x) * (b.x - a.x) + (cz - a.z) * (b.z - a.z)) / lengthSq));
      best = Math.min(best, Math.hypot(cx - a.x - (b.x - a.x) * t, cz - a.z - (b.z - a.z) * t));
    }
  }
  return best;
}
