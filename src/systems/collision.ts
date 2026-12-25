import type { BoxCollider, WorldBounds } from '../types';

export interface CircleResolution {
  x: number;
  z: number;
  hit: boolean;
  normalX: number;
  normalZ: number;
}

export function circlesTouch(
  firstX: number,
  firstZ: number,
  firstRadius: number,
  secondX: number,
  secondZ: number,
  secondRadius: number
): boolean {
  const reach = firstRadius + secondRadius;
  const dx = firstX - secondX;
  const dz = firstZ - secondZ;
  return dx * dx + dz * dz <= reach * reach;
}

/** Offset from a collider's centre, turned into the collider's own axes. */
function intoBox(c: BoxCollider, x: number, z: number): { x: number; z: number; cos: number; sin: number } {
  const dx = x - (c.minX + c.maxX) / 2;
  const dz = z - (c.minZ + c.maxZ) / 2;
  if (!c.rotY) return { x: dx, z: dz, cos: 1, sin: 0 };
  const cos = Math.cos(c.rotY);
  const sin = Math.sin(c.rotY);
  return { x: dx * cos - dz * sin, z: dx * sin + dz * cos, cos, sin };
}

/** Whether a point, grown by `radius`, touches a collider. */
export function touchesCollider(c: BoxCollider, x: number, z: number, radius = 0): boolean {
  const local = intoBox(c, x, z);
  const dx = Math.max(0, Math.abs(local.x) - (c.maxX - c.minX) / 2);
  const dz = Math.max(0, Math.abs(local.z) - (c.maxZ - c.minZ) / 2);
  return dx * dx + dz * dz <= radius * radius;
}

/**
 * Resolves a circle in the XZ plane against a list of box colliders and outer
 * world bounds. Returns the adjusted position and the last collision normal;
 * `onContact` is told about every single one.
 */
export function resolveCircleCollisions(
  x: number,
  z: number,
  radius: number,
  colliders: readonly BoxCollider[],
  bounds: WorldBounds,
  onContact?: (normalX: number, normalZ: number, collider?: BoxCollider) => void
): CircleResolution {
  let outX = x;
  let outZ = z;
  let hit = false;
  let normalX = 0;
  let normalZ = 0;

  // Clamp to world bounds first
  if (outX - radius < bounds.minX) {
    outX = bounds.minX + radius;
    hit = true;
    normalX = 1;
  } else if (outX + radius > bounds.maxX) {
    outX = bounds.maxX - radius;
    hit = true;
    normalX = -1;
  }

  if (outZ - radius < bounds.minZ) {
    outZ = bounds.minZ + radius;
    hit = true;
    normalZ = 1;
  } else if (outZ + radius > bounds.maxZ) {
    outZ = bounds.maxZ - radius;
    hit = true;
    normalZ = -1;
  }

  if (normalX !== 0) onContact?.(normalX, 0);
  if (normalZ !== 0) onContact?.(0, normalZ);

  for (const c of colliders) {
    const local = intoBox(c, outX, outZ);
    const halfX = (c.maxX - c.minX) / 2;
    const halfZ = (c.maxZ - c.minZ) / 2;
    const dx = local.x - Math.max(-halfX, Math.min(halfX, local.x));
    const dz = local.z - Math.max(-halfZ, Math.min(halfZ, local.z));
    const distSq = dx * dx + dz * dz;
    if (distSq >= radius * radius) continue;

    // Push in the box's own axes: outwards, or through the nearest side from inside
    let nx: number;
    let nz: number;
    let push: number;
    if (distSq > 1e-8) {
      const dist = Math.sqrt(distSq);
      nx = dx / dist;
      nz = dz / dist;
      push = radius - dist;
    } else {
      const depthX = halfX - Math.abs(local.x);
      const depthZ = halfZ - Math.abs(local.z);
      nx = depthX <= depthZ ? (local.x > 0 ? 1 : -1) : 0;
      nz = depthX <= depthZ ? 0 : local.z > 0 ? 1 : -1;
      push = Math.min(depthX, depthZ) + radius;
    }
    normalX = nx * local.cos + nz * local.sin;
    normalZ = nz * local.cos - nx * local.sin;
    outX += normalX * push;
    outZ += normalZ * push;
    hit = true;
    onContact?.(normalX, normalZ, c);
  }

  return { x: outX, z: outZ, hit, normalX, normalZ };
}

/**
 * Checks whether a point is clear of colliders for exiting a vehicle.
 */
export function isCircleClear(
  x: number,
  z: number,
  radius: number,
  colliders: readonly BoxCollider[],
  bounds: WorldBounds
): boolean {
  if (
    x - radius < bounds.minX ||
    x + radius > bounds.maxX ||
    z - radius < bounds.minZ ||
    z + radius > bounds.maxZ
  ) {
    return false;
  }
  return !colliders.some((c) => touchesCollider(c, x, z, radius));
}

/**
 * Finds the colliders around a point without looking at the whole city.
 * Colliders pushed to the list later, such as loaded models, are picked up by
 * the next query; they must not move once added.
 */
export class ColliderGrid {
  private readonly cells = new Map<string, BoxCollider[]>();
  private indexed = 0;

  constructor(
    private readonly colliders: readonly BoxCollider[],
    private readonly cellSize = 40
  ) {}

  /** Every collider that may touch the square of half size `reach`, each once. */
  near(x: number, z: number, reach = 12): BoxCollider[] {
    for (; this.indexed < this.colliders.length; this.indexed++) this.insert(this.colliders[this.indexed]);
    const found = new Set<BoxCollider>();
    this.eachCell(x - reach, x + reach, z - reach, z + reach, (key) => {
      for (const collider of this.cells.get(key) ?? []) found.add(collider);
    });
    return [...found];
  }

  private insert(c: BoxCollider): void {
    const halfX = (c.maxX - c.minX) / 2;
    const halfZ = (c.maxZ - c.minZ) / 2;
    const cos = Math.abs(Math.cos(c.rotY ?? 0));
    const sin = Math.abs(Math.sin(c.rotY ?? 0));
    const x = (c.minX + c.maxX) / 2;
    const z = (c.minZ + c.maxZ) / 2;
    const reachX = halfX * cos + halfZ * sin;
    const reachZ = halfX * sin + halfZ * cos;
    this.eachCell(x - reachX, x + reachX, z - reachZ, z + reachZ, (key) => {
      const cell = this.cells.get(key);
      if (cell) cell.push(c);
      else this.cells.set(key, [c]);
    });
  }

  private eachCell(minX: number, maxX: number, minZ: number, maxZ: number, visit: (key: string) => void): void {
    const cell = (value: number): number => Math.floor(value / this.cellSize);
    for (let cx = cell(minX); cx <= cell(maxX); cx++) {
      for (let cz = cell(minZ); cz <= cell(maxZ); cz++) visit(`${cx}:${cz}`);
    }
  }
}
