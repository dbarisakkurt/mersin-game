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

export class Path {
  public readonly points: readonly Point[];
  public readonly length: number;
  private readonly starts: number[] = [0];

  constructor(points: readonly Point[]) {
    if (points.length < 2) throw new RangeError('A path needs at least two points.');
    this.points = points;
    for (let i = 1; i < points.length; i++) {
      this.starts.push(this.starts[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
    }
    this.length = this.starts[points.length - 1];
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

  project(x: number, z: number): Projection {
    let best: Projection = { s: 0, distance: Infinity, offset: Infinity };
    for (let i = 1; i < this.points.length; i++) {
      const [ax, az] = this.points[i - 1];
      const [bx, bz] = this.points[i];
      const segment = this.starts[i] - this.starts[i - 1];
      if (segment === 0) continue;
      const dx = (bx - ax) / segment;
      const dz = (bz - az) / segment;
      const along = Math.max(0, Math.min(segment, (x - ax) * dx + (z - az) * dz));
      const distance = Math.hypot(x - ax - dx * along, z - az - dz * along);
      if (distance < best.distance) {
        const side = (z - az) * dx - (x - ax) * dz;
        best = { s: this.starts[i - 1] + along, distance, offset: Math.sign(side || 1) * distance };
      }
    }
    return best;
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
