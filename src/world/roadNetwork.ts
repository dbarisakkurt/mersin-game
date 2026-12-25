/** The imported street map as measured paths, with fast "what is near here" queries. */
import network from '../data/city/network.json';
import type { Point } from './geo';
import { crossings, Path, type Crossing, type Projection } from './path';
import { junctions } from '../data/city';
import { plotDistance, plotToPath, type Plot } from './plots';
import { createRoundabout, ROUNDABOUT_WALK, type Roundabout } from './roundabout';

export interface Road {
  id: string;
  label: string;
  /** One of the named boulevards and avenues, not a side street. */
  main: boolean;
  /** Kerb to kerb. */
  width: number;
  medianWidth: number;
  lanes: number;
  /** Pavement on each side. */
  walk: number;
  path: Path;
}

const toPath = (points: number[][]): Path => new Path(points.map(([x, z]): Point => [x, z]));

export const ROADS: readonly Road[] = network.roads.map(({ points, ...road }) => ({
  ...road,
  walk: road.medianWidth > 0 ? 7 : road.main ? 4 : 2.8,
  path: toPath(points),
}));
export const MAIN_ROADS: readonly Road[] = ROADS.filter((road) => road.main);

export function roadById(id: string): Road {
  const road = ROADS.find((candidate) => candidate.id === id);
  if (!road) throw new Error(`Unknown road "${id}" in network.json.`);
  return road;
}

/** Runs west to east, so the sea is on its right. */
export const COAST = toPath(network.coast);
export const RIVER = toPath(network.river);
export const RIVER_WIDTH = 15;
/** OpenStreetMap positions, before anything was moved to make room. */
export const OSM_PLACES: Readonly<Record<string, number[]>> = network.places;

export const isSea = (x: number, z: number): boolean => COAST.project(x, z).offset > 0;

const CELL = 60;
const cells = new Map<string, Set<Road>>();
for (const road of ROADS) {
  for (const s of road.path.stations(0, road.path.length, 20)) {
    const { x, z } = road.path.at(s);
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        const key = `${Math.floor(x / CELL) + i}:${Math.floor(z / CELL) + j}`;
        const cell = cells.get(key) ?? new Set();
        cells.set(key, cell.add(road));
      }
    }
  }
}

/** Roads whose centre line may be within 60 m of a point. */
export function roadsNear(x: number, z: number): Iterable<Road> {
  return cells.get(`${Math.floor(x / CELL)}:${Math.floor(z / CELL)}`) ?? [];
}

export interface RoadHit extends Projection {
  road: Road;
}

/** The road whose kerb is closest; negative `clearance` means on the asphalt. */
export function nearestRoad(x: number, z: number, among: Iterable<Road> = roadsNear(x, z)): (RoadHit & { clearance: number }) | null {
  let best: (RoadHit & { clearance: number }) | null = null;
  for (const road of among) {
    const hit = road.path.project(x, z);
    const clearance = hit.distance - road.width / 2;
    if (!best || clearance < best.clearance) best = { ...hit, road, clearance };
  }
  return best;
}

export const ROUNDABOUTS: readonly Roundabout[] = junctions.roundabouts.map((data) => createRoundabout(data, ROADS));

/** The roundabout within whose outer kerb, or `margin` metres around it, a point lies. */
export const roundaboutAt = (x: number, z: number, margin = 0): Roundabout | null =>
  ROUNDABOUTS.find((ring) => Math.hypot(x - ring.x, z - ring.z) < ring.outer + margin) ?? null;

/** The roundabout where two roads meet at a point. */
export const roundaboutOf = (a: Road, b: Road, x: number, z: number): Roundabout | null =>
  ROUNDABOUTS.find((ring) => ring.roads.includes(a.id) && ring.roads.includes(b.id) && Math.hypot(x - ring.x, z - ring.z) < 5) ?? null;

/** Whether a point lies in a roundabout or on the asphalt of some road other than `except`. */
export function onRoad(x: number, z: number, margin = 0, except?: Road): boolean {
  if (roundaboutAt(x, z, margin)) return true;
  for (const road of roadsNear(x, z)) {
    if (road !== except && road.path.project(x, z).distance < road.width / 2 + margin) return true;
  }
  return false;
}

/** Whether a plot keeps off every road and its pavement, the river, and the shore. */
export function plotIsFree(plot: Plot, { gap = 1, shore = 0, among = ROADS }: { gap?: number; shore?: number; among?: readonly Road[] } = {}): boolean {
  const reach = Math.hypot(plot.width, plot.depth) / 2;
  if (COAST.project(plot.x, plot.z).offset > -reach - shore && COAST.project(plot.x, plot.z).offset > -shore) return false;
  if (plotToPath(plot, COAST) < shore) return false;
  if (plotToPath(plot, RIVER) < RIVER_WIDTH / 2 + 5) return false;
  if (ROUNDABOUTS.some((ring) => plotDistance(plot, ring.x, ring.z) < ring.outer + ROUNDABOUT_WALK + gap)) return false;
  const nearby = reach < CELL / 2 ? new Set([...roadsNear(plot.x, plot.z)].filter((road) => among.includes(road))) : among;
  for (const road of nearby) {
    if (plotToPath(plot, road.path) < road.width / 2 + road.walk + gap) return false;
  }
  return true;
}

export interface Junction extends Crossing {
  a: Road;
  b: Road;
}

/** Where the main roads meet each other. */
export const MAIN_JUNCTIONS: readonly Junction[] = MAIN_ROADS.flatMap((a, i) =>
  MAIN_ROADS.slice(i + 1).flatMap((b) => crossings(a.path, b.path).map((crossing) => ({ ...crossing, a, b })))
);
