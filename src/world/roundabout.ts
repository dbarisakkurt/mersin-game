/** A round junction with an island that everybody drives round anticlockwise. No Three.js here. */
import type { RoundaboutData } from '../data/city/types';
import type { Point } from './geo';
import { crossings, Path } from './path';

/** Pavement around the outside. */
export const ROUNDABOUT_WALK = 5;
const STEP = Math.PI / 36;

interface Street {
  id: string;
  path: Path;
}

/** Where a road comes out of the ring. */
export interface Arm {
  road: string;
  /** Direction along the road that leads away from the island. */
  dir: 1 | -1;
  /** Seen from the island, with south at +90 degrees; in radians. */
  angle: number;
}

export interface Roundabout {
  id: string;
  /** English name, for the map and the directions. */
  name: string;
  x: number;
  z: number;
  /** Middle of the carriageway, and its inner and outer kerb. */
  radius: number;
  inner: number;
  outer: number;
  roads: readonly string[];
  /** Traffic lights stand where the roads come in. */
  lights: boolean;
  /** In the order one passes them, driving round. */
  arms: readonly Arm[];
  /** Once round, in driving direction. */
  ring: Path;
}

const FULL = Math.PI * 2;
/** How far one drives round from one direction to another. */
export const sweepBetween = (from: number, to: number): number => (((from - to) % FULL) + FULL) % FULL;

const onCircle = ({ x, z }: { x: number; z: number }, radius: number, angle: number): Point => [x + Math.cos(angle) * radius, z + Math.sin(angle) * radius];

/** Points on the way round, both ends included. */
export function arc(centre: { x: number; z: number }, radius: number, from: number, sweep: number): Point[] {
  const parts = Math.max(1, Math.ceil(sweep / STEP));
  return Array.from({ length: parts + 1 }, (_, i) => onCircle(centre, radius, from - (sweep * i) / parts));
}

export function createRoundabout({ id, name, roads, x: nearX, z: nearZ, radius, width, lights = false }: RoundaboutData, streets: readonly Street[]): Roundabout {
  const members = roads.map((road) => {
    const street = streets.find((candidate) => candidate.id === road);
    if (!street) throw new Error(`Unknown road "${road}" at roundabout "${id}".`);
    return street;
  });
  const [first, second] = members;
  const [middle] = crossings(first.path, second.path).sort((a, b) => Math.hypot(a.x - nearX, a.z - nearZ) - Math.hypot(b.x - nearX, b.z - nearZ));
  if (!middle) throw new Error(`The roads of roundabout "${id}" do not meet.`);
  const { x, z } = middle;
  const outer = radius + width / 2;
  const arms = members.flatMap(({ id: road, path }) => {
    const { s } = path.project(x, z);
    return ([1, -1] as const).flatMap((dir): Arm[] => {
      const at = s + dir * outer;
      if (at < 0 || at > path.length) return [];
      const spot = path.at(at);
      return [{ road, dir, angle: Math.atan2(spot.z - z, spot.x - x) }];
    });
  }).sort((a, b) => b.angle - a.angle);
  return { id, name, x, z, radius, inner: radius - width / 2, outer, roads, lights, arms, ring: new Path(arc({ x, z }, radius, 0, FULL)) };
}
