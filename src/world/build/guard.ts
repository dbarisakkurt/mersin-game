import type { Path } from '../path';
import type { CityContext } from './place';

/** Boxes along a path that keep people and cars out of the water. */
export function guard(city: CityContext, path: Path, from: number, to: number, offset: number, label: string): void {
  const pieces = Math.max(1, Math.ceil((to - from) / 8));
  for (let i = 0; i < pieces; i++) {
    const length = (to - from) / pieces;
    const { x, z, dx, dz } = path.beside(from + length * (i + 0.5), offset);
    city.colliders.push({
      minX: x - length / 2 - 0.2, maxX: x + length / 2 + 0.2, minZ: z - 0.45, maxZ: z + 0.45, rotY: Math.atan2(-dz, dx), label,
    });
  }
}
