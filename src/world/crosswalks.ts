/**
 * Where people cross the streets: at the traffic lights, between them, where a
 * side street comes out, and in front of the schools. No Three.js here.
 */
import { props, sites } from '../data/city';
import type { Placement, SiteType } from '../data/city/types';
import { hasBikeLane } from './bikeLanes';
import { junctionAngle, OPEN_GROUNDS, resolvePlacement, SITE_PLOTS, stopDistance, TRAFFIC_SIGNALS } from './layout';
import { nearOverpass } from './overpass';
import { crossings } from './path';
import { plotContains, toWorld } from './plots';
import { MAIN_JUNCTIONS, MAIN_ROADS, nearestRoad, onRoad, RIVER, RIVER_WIDTH, ROADS, roadsNear, roundaboutAt, type Road } from './roadNetwork';
import { underpassOn } from './underpass';

/** Length of the stripes, along the road. */
export const CROSSWALK_DEPTH = 3.4;
/** Wanted distance between two crossings of a boulevard. */
const SPACING = 130;
/** Crossings between the lights stay this far from the junctions. */
const JUNCTION_GAP = 32;
const SCHOOLS: ReadonlySet<SiteType> = new Set<SiteType>(['elementarySchool', 'highSchool', 'icelLisesi']);

export interface Crosswalk {
  road: Road;
  /** Metres along the road. */
  s: number;
  kind: 'lights' | 'zebra' | 'sideStreet' | 'school';
  /** Side streets: the direction of travel that comes out at the main road. */
  towards?: 1 | -1;
}

const found = new Map<Road, Crosswalk[]>();
const on = (road: Road): Crosswalk[] => found.get(road) ?? [];
const add = (crosswalk: Crosswalk): void => {
  found.set(crosswalk.road, [...on(crosswalk.road), crosswalk]);
};
const isApart = (road: Road, s: number, gap: number): boolean => on(road).every((other) => Math.abs(other.s - s) >= gap);

/** Stands and stops at the kerb; nobody steps onto the road behind them. */
export const AT_THE_KERB = ([
  props.busStops, props.foodStands, props.simitCarts, props.pamukSekeriCarts, props.billboards, props.atms, props.destinationSigns, props.overheadSigns, props.cityLimitSigns,
] as ReadonlyArray<readonly Placement[]>).flatMap((items) => items.map(resolvePlacement));

/** Whether the stripes lie on this road alone, with a free pavement at both ends. */
function isClear(road: Road, s: number): boolean {
  if (s < 5 || s > road.path.length - 5 || underpassOn(road, s, 12)) return false;
  if (hasBikeLane(road, s, 1) || hasBikeLane(road, s, -1)) return false;
  const middle = road.path.at(s);
  if (RIVER.project(middle.x, middle.z).distance < RIVER_WIDTH / 2 + 14 || roundaboutAt(middle.x, middle.z, 34)) return false;
  for (const side of [-1, 1]) {
    const kerb = road.path.beside(s, side * (road.width / 2 + 1.2));
    if (nearOverpass(kerb.x, kerb.z, 8) || AT_THE_KERB.some(({ x, z }) => Math.hypot(x - kerb.x, z - kerb.z) < 6)) return false;
    if (OPEN_GROUNDS.some((plot) => plotContains(plot, kerb.x, kerb.z))) return false;
  }
  return [-CROSSWALK_DEPTH / 2, 0, CROSSWALK_DEPTH / 2].every((along) =>
    [-1, -0.5, 0, 0.5, 1].every((across) => {
      const { x, z } = road.path.beside(s + along, across * (road.width / 2 + 0.6));
      return !onRoad(x, z, 0.4, road);
    })
  );
}

const isAwayFromJunctions = (road: Road, s: number): boolean =>
  MAIN_JUNCTIONS.every(({ a, b, sA, sB }) => (a !== road || Math.abs(sA - s) > JUNCTION_GAP) && (b !== road || Math.abs(sB - s) > JUNCTION_GAP));

/** The free spot closest to `s`, or null within `reach` metres. */
function closest(s: number, reach: number, test: (s: number) => boolean): number | null {
  for (let away = 0; away <= reach; away += 2) {
    for (const spot of [s + away, s - away]) if (test(spot)) return spot;
  }
  return null;
}

// At the lights
for (const signal of TRAFFIC_SIGNALS) {
  const angle = junctionAngle(signal);
  for (const [road, other, middle] of [[signal.a, signal.b, signal.sA], [signal.b, signal.a, signal.sB]] as const) {
    if (signal.extraArm && road === signal.a) continue;
    const reach = stopDistance(road, other, angle) - 1.5;
    for (const s of [middle - reach, middle + reach]) if (s > 2 && s < road.path.length - 2) add({ road, s, kind: 'lights' });
  }
}

// In front of the schools, on the street that the gate looks at
export interface SchoolZone {
  id: string;
  road: Road;
  s: number;
}
export const SCHOOL_ZONES: readonly SchoolZone[] = sites.filter(({ type }) => SCHOOLS.has(type)).flatMap(({ id }): SchoolZone[] => {
  const plot = SITE_PLOTS.find((candidate) => candidate.id === id);
  if (!plot) return [];
  const gate = toWorld(plot, 0, plot.depth / 2 + 4);
  const hit = nearestRoad(gate.x, gate.z);
  if (!hit) return [];
  const { road } = hit;
  const existing = on(road).find(({ s }) => Math.abs(s - hit.s) < 30);
  if (existing) return [{ id, road, s: existing.s }];
  const s = closest(hit.s, 50, (spot) => isClear(road, spot) && isApart(road, spot, 25));
  if (s === null) return [];
  add({ road, s, kind: 'school' });
  return [{ id, road, s }];
});

// Along the boulevards: first near the bus stops, then wherever the way to the next one is long
const boulevards = MAIN_ROADS.filter(({ id }) => id !== 'havalimani');
const suits = (road: Road, gap: number) => (s: number): boolean => isApart(road, s, gap) && isAwayFromJunctions(road, s) && isClear(road, s);
for (const { on: id, x, z } of props.busStops) {
  const road = boulevards.find((candidate) => candidate.id === id);
  if (!road) continue;
  const s = closest(road.path.project(x, z).s, 30, suits(road, 60));
  if (s !== null) add({ road, s, kind: 'zebra' });
}
for (const road of boulevards) {
  const stops = [0, ...on(road).map(({ s }) => s).sort((a, b) => a - b), road.path.length];
  stops.slice(1).forEach((to, i) => {
    const from = stops[i];
    const parts = Math.round((to - from) / SPACING);
    for (let part = 1; part < parts; part++) {
      const s = closest(from + ((to - from) * part) / parts, SPACING / 3, suits(road, 60));
      if (s !== null) add({ road, s, kind: 'zebra' });
    }
  });
}

// Across the side streets, in line with the pavement of the main road
for (const road of ROADS) {
  if (road.main) continue;
  for (const main of roadsMetBy(road)) {
    for (const { sA } of crossings(road.path, main.path)) {
      for (const towards of [1, -1] as const) {
        const edge = main.width / 2 + CROSSWALK_DEPTH / 2 + 0.6;
        const s = Array.from({ length: 9 }, (_, i) => sA - towards * (edge + i)).find((spot) => isClear(road, spot));
        if (s !== undefined && isApart(road, s, 12)) add({ road, s, kind: 'sideStreet', towards });
      }
    }
  }
}

/** The main roads that a side street touches somewhere. */
function roadsMetBy(road: Road): Set<Road> {
  return new Set(road.path.points.flatMap(([x, z]) => [...roadsNear(x, z)].filter(({ main }) => main)));
}

export const CROSSWALKS: readonly Crosswalk[] = [...found.values()].flat();

/** Whether a point is on a crossing or where people wait for it; nothing stands there. */
export function nearCrosswalk(x: number, z: number, margin = 0.6): boolean {
  for (const road of roadsNear(x, z)) {
    const crosswalks = on(road);
    if (crosswalks.length === 0) continue;
    const { s, distance } = road.path.project(x, z);
    if (distance < road.width / 2 + 3 && crosswalks.some((crosswalk) => Math.abs(crosswalk.s - s) < CROSSWALK_DEPTH / 2 + margin)) return true;
  }
  return false;
}

/** Whether the stripes, and `margin` metres before and behind them, cover the road at `s`. */
export const isOnCrosswalk = (road: Road, s: number, margin = 0): boolean => on(road).some((crosswalk) => Math.abs(crosswalk.s - s) < CROSSWALK_DEPTH / 2 + margin);
