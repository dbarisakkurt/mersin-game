/** Polylines measured in metres along their length. No Three.js here. */
import type { Point } from './geo';

export interface PathPoint {
  x: number;
  z: number;
  /** Unit vector along the path. */
  dx: number;
  dz: number;
}

export interface Projection {
  /** Metres from the start of the path. */
  s: number;
  distance: number;
  /** Signed distance, positive to the right of the travel direction. */
  offset: number;
}

/** Segments that share a bounding box. */
const RUN = 8;
/** Leaves room for rounding, so that the shortcuts never change a result. */
const SAFE = 1 + 1e-9;

export class Path {
  public readonly points: readonly Point[];
  public readonly length: number;
  private readonly starts: number[] = [0];
  /** The points one after the other: x, z, x, z… */
  private readonly flat: Float64Array;
  /** Around every stretch of `RUN` segments: least x and z, greatest x and z. */
  private readonly boxes: number[] = [];
  private readonly bounds: readonly [minX: number, minZ: number, maxX: number, maxZ: number];

  constructor(points: readonly Point[]) {
    if (points.length < 2) throw new RangeError('A path needs at least two points.');
    this.points = points;
    for (let i = 1; i < points.length; i++) {
      this.starts.push(this.starts[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
    }
    this.length = this.starts[points.length - 1];
    this.flat = Float64Array.from(points.flat());
    const around = (some: readonly Point[]): [number, number, number, number] => {
      const [xs, zs] = [some.map(([x]) => x), some.map(([, z]) => z)];
      return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
    };
    for (let first = 0; first < points.length - 1; first += RUN) this.boxes.push(...around(points.slice(first, first + RUN + 1)));
    this.bounds = around(points);
  }

  /** Position and direction `s` metres along; past the ends it goes straight on. */
  at(s: number): PathPoint {
    let low = 0;
    let high = this.points.length - 2;
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (this.starts[middle] <= s) low = middle;
      else high = middle - 1;
    }
    const [ax, az] = this.points[low];
    const [bx, bz] = this.points[low + 1];
    const segment = this.starts[low + 1] - this.starts[low] || 1;
    const dx = (bx - ax) / segment;
    const dz = (bz - az) / segment;
    const along = s - this.starts[low];
    return { x: ax + dx * along, z: az + dz * along, dx, dz };
  }

  /** Point `offset` metres to the right of the path, with a smoothed direction. */
  beside(s: number, offset: number): PathPoint {
    const { x, z } = this.at(s);
    const onPath = Math.max(0, Math.min(this.length, s));
    const back = this.at(Math.max(0, onPath - 3));
    const ahead = this.at(Math.min(this.length, onPath + 3));
    const reach = Math.hypot(ahead.x - back.x, ahead.z - back.z) || 1;
    const dx = (ahead.x - back.x) / reach;
    const dz = (ahead.z - back.z) / reach;
    return { x: x - dz * offset, z: z + dx * offset, dx, dz };
  }

  /** The point of the path closest to (x, z). Called hundreds of thousands of times while the city is laid out. */
  project(x: number, z: number): Projection {
    const { flat, starts, boxes } = this;
    let closest = Infinity;
    let from = 0;
    let along = 0;
    let side = 0;
    for (let first = 1, box = 0; first < starts.length; first += RUN, box += 4) {
      // Nothing in this stretch can be closer than its bounding box
      const outX = Math.max(boxes[box] - x, x - boxes[box + 2], 0);
      const outZ = Math.max(boxes[box + 1] - z, z - boxes[box + 3], 0);
      if (outX * outX + outZ * outZ > closest * closest * SAFE) continue;
      for (let i = first; i < starts.length && i < first + RUN; i++) {
        const segment = starts[i] - starts[i - 1];
        if (segment === 0) continue;
        const ax = flat[i * 2 - 2];
        const az = flat[i * 2 - 1];
        const dx = (flat[i * 2] - ax) / segment;
        const dz = (flat[i * 2 + 1] - az) / segment;
        const t = Math.max(0, Math.min(segment, (x - ax) * dx + (z - az) * dz));
        const awayX = x - ax - dx * t;
        const awayZ = z - az - dz * t;
        if (awayX * awayX + awayZ * awayZ > closest * closest * SAFE) continue;
        const distance = Math.hypot(awayX, awayZ);
        if (distance >= closest) continue;
        closest = distance;
        from = starts[i - 1];
        along = t;
        side = (z - az) * dx - (x - ax) * dz;
      }
    }
    return { s: from + along, distance: closest, offset: Math.sign(side || 1) * closest };
  }

  /** Whether some of the path may lie within `reach` metres of (x, z). */
  mayReach(x: number, z: number, reach: number): boolean {
    const [minX, minZ, maxX, maxZ] = this.bounds;
    return x > minX - reach && x < maxX + reach && z > minZ - reach && z < maxZ + reach;
  }

  /** Distances along the path, at most `step` apart, that include both ends and every corner in between. */
  stations(from = 0, to = this.length, step = 8): number[] {
    const marks = [from, ...this.starts.filter((s) => s > from + 0.01 && s < to - 0.01), to];
    return marks.flatMap((mark, i) => {
      if (i === 0) return [mark];
      const parts = Math.ceil((mark - marks[i - 1]) / step);
      return Array.from({ length: parts }, (_, k) => marks[i - 1] + ((mark - marks[i - 1]) * (k + 1)) / parts);
    });
  }
}

export interface Crossing {
  x: number;
  z: number;
  /** Where the crossing is along each path. */
  sA: number;
  sB: number;
}

/** Places where two paths cross, or where one ends on the other. */
export function crossings(a: Path, b: Path, touch = 1.5): Crossing[] {
  const found: Crossing[] = [];
  const add = (crossing: Crossing): void => {
    if (!found.some(({ x, z }) => Math.hypot(x - crossing.x, z - crossing.z) < 12)) found.push(crossing);
  };
  let walked = 0;
  for (let i = 1; i < a.points.length; i++) {
    const [px, pz] = a.points[i - 1];
    const [rx, rz] = [a.points[i][0] - px, a.points[i][1] - pz];
    const segment = Math.hypot(rx, rz);
    for (let j = 1; j < b.points.length; j++) {
      const [qx, qz] = b.points[j - 1];
      const [sx, sz] = [b.points[j][0] - qx, b.points[j][1] - qz];
      const cross = rx * sz - rz * sx;
      if (Math.abs(cross) < 1e-9) continue;
      const t = ((qx - px) * sz - (qz - pz) * sx) / cross;
      const u = ((qx - px) * rz - (qz - pz) * rx) / cross;
      if (t < 0 || t > 1 || u < 0 || u > 1) continue;
      const [x, z] = [px + rx * t, pz + rz * t];
      add({ x, z, sA: walked + segment * t, sB: b.project(x, z).s });
    }
    walked += segment;
  }
  for (const s of [0, a.length]) {
    const { x, z } = a.at(s);
    const hit = b.project(x, z);
    if (hit.distance < touch) add({ x, z, sA: s, sB: hit.s });
  }
  for (const s of [0, b.length]) {
    const { x, z } = b.at(s);
    const hit = a.project(x, z);
    if (hit.distance < touch) add({ x, z, sA: hit.s, sB: s });
  }
  return found;
}
