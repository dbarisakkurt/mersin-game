/**
 * Where things stand, derived from the JSON files in `src/data/city/`. To
 * change the city edit the JSON; this module only resolves references.
 *
 * Coordinates are metres: +X is east and +Z is south, true to the compass.
 * Places are a third of their real distance apart (see `geo.ts`).
 */
import { junctions, landmarkEntries, landmarks, sites } from '../data/city';
import type { Placement } from '../data/city/types';
import { plotCorners, toWorld, type Plot } from './plots';
import { crossings } from './path';
import { COAST, MAIN_JUNCTIONS, roadById, ROADS, roundaboutOf, type Junction, type Road } from './roadNetwork';
import { isGradeSeparated } from './underpass';

export { LANE_WIDTH, laneOffsets } from './lanes';

const RADIANS = Math.PI / 180;

export interface Position {
  x: number;
  z: number;
  rotY: number;
}

/**
 * World position of a JSON placement. With `on` it snaps to that road (or the
 * `coast`) and moves `offset` metres to its right; `rotDeg` is then relative
 * to facing away from the road, or out to sea.
 */
export function resolvePlacement({ x, z, rotDeg = 0, on, offset = 0 }: Placement): Position {
  if (on === undefined) return { x, z, rotY: rotDeg * RADIANS };
  const path = on === 'coast' ? COAST : roadById(on).path;
  const spot = path.beside(path.project(x, z).s, offset);
  const outward = offset < 0 && on !== 'coast' ? Math.PI : 0;
  return { x: spot.x, z: spot.z, rotY: Math.atan2(-spot.dz, spot.dx) + outward + rotDeg * RADIANS };
}

/** The ground a landmark or public building takes up, from its local [minX, minZ, maxX, maxZ]. */
export function resolvePlot({ x, z, rotDeg, plot: [minX, minZ, maxX, maxZ] }: { x: number; z: number; rotDeg: number; plot: number[] }): Plot {
  const rotY = rotDeg * RADIANS;
  const centre = toWorld({ x, z, rotY }, (minX + maxX) / 2, (minZ + maxZ) / 2);
  return { ...centre, width: maxX - minX, depth: maxZ - minZ, rotY };
}

export function landmarkPosition(id: keyof typeof landmarks): Position {
  return resolvePlacement(landmarks[id]);
}

export const LANDMARK_PLOTS: ReadonlyArray<Plot & { id: string }> = landmarkEntries.flatMap(([id, { plot, ...rest }]) =>
  plot ? [{ id, ...resolvePlot({ ...rest, plot }) }] : []
);
/** Grounds with a street through them, and gates one drives in at; nothing that lines a street is put here. */
export const OPEN_GROUNDS: ReadonlyArray<Plot & { id: string }> = [
  ...landmarkEntries.flatMap(([id, { grounds, ...rest }]) => (grounds ? [{ id, ...resolvePlot({ ...rest, plot: grounds }) }] : [])),
  ...sites.flatMap(({ gate, ...site }) => (gate ? [{ id: site.id, ...resolvePlot({ ...site, plot: gate }) }] : [])),
];
export const SITE_PLOTS: ReadonlyArray<Plot & { id: string }> = sites.map((site) => ({ id: site.id, ...resolvePlot(site) }));

const allPoints = ROADS.flatMap((road) => road.path.points);
const plotPoints = LANDMARK_PLOTS.flatMap(plotCorners);
/** The player can go a little beyond the last street, and never past the airport or the castle in the sea. */
export const WORLD_BOUNDS = {
  minX: Math.min(...allPoints.map(([x]) => x), ...plotPoints.map(({ x }) => x)) - 40,
  maxX: Math.max(...allPoints.map(([x]) => x), ...plotPoints.map(({ x }) => x)) + 40,
  minZ: Math.min(...allPoints.map(([, z]) => z), ...plotPoints.map(({ z }) => z)) - 60,
  maxZ: Math.max(...allPoints.map(([, z]) => z), ...plotPoints.map(({ z }) => z)) + 60,
};

/** Kültür Park runs along the coast road, from Mezitli to the harbour. */
export const CORNICHE = (() => {
  const menderes = roadById('menderes').path;
  const harbor = landmarkPosition('harbor');
  const marina = landmarkPosition('marina');
  const middle = COAST.project(marina.x, marina.z).s;
  return {
    start: COAST.project(menderes.points[0][0], menderes.points[0][1]).s + 25,
    end: COAST.project(harbor.x, harbor.z).s - 175,
    /** The marina shops stand on the shore here instead of the park. */
    marina: [middle - 220, middle + 150] as const,
  };
})();
/** Strips of the corniche, in metres inland from the waterline. */
export const CORNICHE_STRIPS = {
  promenade: { offset: 5, width: 6.4 },
  lawn: { offset: 19, width: 22 },
  runningTrack: { offset: 31.4, width: 2.2 },
  bikePath: { offset: 34.5, width: 3 },
} as const;

export const onCorniche = (s: number, margin = 0): boolean =>
  s > CORNICHE.start + margin && s < CORNICHE.end - margin && (s < CORNICHE.marina[0] - margin || s > CORNICHE.marina[1] + margin);

// --- Traffic signals ----------------------------------------------------------

export interface TrafficSignal extends Junction {
  id: string;
  offset: number;
  /** A further arm `b` of a junction that is listed already; `a` has its lights there. */
  extraArm?: boolean;
}

/** Angle between two roads where they meet, 0 (merging) to 90 degrees. */
export function junctionAngle({ a, b, sA, sB }: Junction): number {
  const one = a.path.at(sA);
  const other = b.path.at(sB);
  return Math.acos(Math.min(1, Math.abs(one.dx * other.dx + one.dz * other.dz))) / RADIANS;
}

/** How far before the middle of a junction the traffic on `road` stops. */
export function stopDistance(road: Road, other: Road, angle: number): number {
  const slant = Math.max(0.5, Math.sin(angle * RADIANS));
  return (other.width / 2 + (road.width / 2) * Math.cos(angle * RADIANS)) / slant + 5;
}

/** From the outer kerb of a roundabout with lights to the stop line in front of it. */
const RING_STOP = 9;

/** How far before the middle of a junction with lights the traffic on one of its two roads stops. */
export function signalReach(signal: Junction, road: Road): number {
  const { a, b, x, z } = signal;
  const ring = roundaboutOf(a, b, x, z);
  return ring ? ring.outer + RING_STOP : stopDistance(road, road === a ? b : a, junctionAngle(signal));
}

const goesWithoutLights = ({ a, b, x, z }: Junction): boolean =>
  roundaboutOf(a, b, x, z)?.lights === false || isGradeSeparated(a, b, x, z) ||
  junctions.withoutLights.some((spot) => spot.roads.includes(a.id) && spot.roads.includes(b.id) && Math.hypot(spot.x - x, spot.z - z) < 15);

export const TRAFFIC_SIGNALS: readonly TrafficSignal[] = (() => {
  const signals = MAIN_JUNCTIONS.filter((junction) => junction.a.width + junction.b.width > 30 && junctionAngle(junction) > 30)
    .map((junction, i): TrafficSignal => ({ ...junction, id: `${junction.a.id}-${junction.b.id}`, offset: (i % 2) * 6 }))
    .filter((junction) => !goesWithoutLights(junction));
  const arms = junctions.extraArms.map(({ roads: [main, side], joins }): TrafficSignal => {
    const [a, b] = [roadById(main), roadById(side)];
    const signal = signals.find((candidate) => candidate.a === a && candidate.b.id === joins);
    const [crossing] = crossings(a.path, b.path);
    if (!signal || !crossing) throw new Error(`"${side}" does not reach the lights of "${main}" and "${joins}".`);
    return { ...crossing, a, b, id: `${main}-${side}`, offset: signal.offset, extraArm: true };
  });
  return [...signals, ...arms];
})();

export type SignalState = 'a-green' | 'a-yellow' | 'b-green' | 'b-yellow';
export type SignalColor = 'green' | 'yellow' | 'red';
/** Which road of the junction: `a` or `b`. */
export type SignalAxis = 'a' | 'b';

/** 24 s signal cycle: green 10 s and amber 2 s for each road in turn. */
export function signalStateAt(time: number, offset = 0): SignalState {
  const t = (((time + offset) % 24) + 24) % 24;
  if (t < 10) return 'a-green';
  if (t < 12) return 'a-yellow';
  if (t < 22) return 'b-green';
  return 'b-yellow';
}

export function signalColorForAxis(time: number, axis: SignalAxis, offset = 0): SignalColor {
  const state = signalStateAt(time, offset);
  if (!state.startsWith(axis)) return 'red';
  return state.endsWith('green') ? 'green' : 'yellow';
}

