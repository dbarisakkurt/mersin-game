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

/**
 * Shortest distance from the plot's outline to a path; 0 when the path enters the plot. Anything
 * from `within` metres on may come back as Infinity, which is found out much faster.
 */
export function plotToPath(plot: Plot, path: Path, within = Infinity): number {
  const halfW = plot.width / 2;
  const halfD = plot.depth / 2;
  const reach = Math.hypot(halfW, halfD);
  if (!path.mayReach(plot.x, plot.z, reach + within)) return Infinity;
  const { points } = path;
  const cos = Math.cos(plot.rotY);
  const sin = Math.sin(plot.rotY);
  let best = Infinity;
  for (let i = 1; i < points.length; i++) {
    const far = reach + Math.min(best, within);
    const fromX = points[i - 1][0] - plot.x;
    const fromZ = points[i - 1][1] - plot.z;
    const toX = points[i][0] - plot.x;
    const toZ = points[i][1] - plot.z;
    if ((fromX > far && toX > far) || (fromX < -far && toX < -far) || (fromZ > far && toZ > far) || (fromZ < -far && toZ < -far)) continue;
    const ax = fromX * cos - fromZ * sin;
    const az = fromX * sin + fromZ * cos;
    const bx = toX * cos - toZ * sin;
    const bz = toX * sin + toZ * cos;
    if (entersBox(ax, az, bx, bz, halfW, halfD)) return 0;
    best = Math.min(
      best,
      Math.hypot(Math.max(0, Math.abs(ax) - halfW), Math.max(0, Math.abs(az) - halfD)),
      Math.hypot(Math.max(0, Math.abs(bx) - halfW), Math.max(0, Math.abs(bz) - halfD))
    );
    const lengthSq = (bx - ax) ** 2 + (bz - az) ** 2 || 1;
    for (let corner = 0; corner < 4; corner++) {
      const cx = corner === 0 || corner === 3 ? -halfW : halfW;
      const cz = corner < 2 ? -halfD : halfD;
      const t = Math.max(0, Math.min(1, ((cx - ax) * (bx - ax) + (cz - az) * (bz - az)) / lengthSq));
      best = Math.min(best, Math.hypot(cx - ax - (bx - ax) * t, cz - az - (bz - az) * t));
    }
  }
  return best;
}

/** Whether a line from a to b touches the rectangle around (0, 0). */
function entersBox(ax: number, az: number, bx: number, bz: number, halfW: number, halfD: number): boolean {
  let enter = 0;
  let leave = 1;
  for (let axis = 0; axis < 2; axis++) {
    const from = axis === 0 ? ax : az;
    const change = axis === 0 ? bx - ax : bz - az;
    const half = axis === 0 ? halfW : halfD;
    if (Math.abs(change) < 1e-9) {
      if (Math.abs(from) > half) return false;
      continue;
    }
    const t1 = (-half - from) / change;
    const t2 = (half - from) / change;
    enter = Math.max(enter, Math.min(t1, t2));
    leave = Math.min(leave, Math.max(t1, t2));
  }
  return enter <= leave;
}
