/** Where one can turn from one road into another. No Three.js here. */
import { junctionAngle, laneOffsets, TRAFFIC_SIGNALS } from './layout';
import { crossings, Path } from './path';
import { ROADS, roundaboutOf, type Road } from './roadNetwork';
import type { Roundabout } from './roundabout';
import { easeBetween, onLane, roundaboutTurns } from './roundaboutTurns';
import { isGradeSeparated, underpassOn } from './underpass';

export type Direction = 1 | -1;

/** One lane-following trip: a direction along a road, `offset` metres right of its centre line. */
export interface Route {
  road: Road;
  dir: Direction;
  lane: number;
  offset: number;
}

/** Another road met on the way. */
export interface Exit {
  /** Where the junction is along the road one is on, and along the other. */
  s: number;
  other: Road;
  sOther: number;
  signalled: boolean;
  /** How sharply the roads meet, 0 to 90 degrees. */
  angle: number;
  roundabout: Roundabout | null;
  /** One road passes below the other; only their outer lanes meet. */
  separated: boolean;
}

export type TurnSide = 'left' | 'right' | 'straight';

/** The way from one lane to another, as a quadratic curve or along a line. */
export interface Turn {
  side: TurnSide;
  exit: Exit;
  route: Route;
  /** Where it leaves the first road and arrives on the second. */
  from: number;
  to: number;
  /** Where the two lanes would meet. */
  corner: { x: number; z: number };
  /** Set for the longer ways, round a roundabout or straight across a junction. */
  line?: Path;
}

/** Kerb-parked cars leave less room on the right-hand side of wide side streets. */
export function routeOn(road: Road, dir: Direction, lane: number): Route {
  const offsets = laneOffsets(road);
  const index = Math.max(0, Math.min(lane, offsets.length - 1));
  const beside = !road.main && road.width >= 8 && dir > 0 ? Math.min(offsets[index], 1) : offsets[index];
  return { road, dir, lane: index, offset: dir * beside };
}

const isSignalled = (a: Road, b: Road, x: number, z: number): boolean =>
  TRAFFIC_SIGNALS.some((signal) => (signal.a === a || signal.a === b) && (signal.b === a || signal.b === b) && Math.hypot(signal.x - x, signal.z - z) < 5);

const bounds = new Map(
  ROADS.map(({ id, path: { points } }) => {
    const xs = points.map(([x]) => x);
    const zs = points.map(([, z]) => z);
    return [id, { minX: Math.min(...xs) - 2, maxX: Math.max(...xs) + 2, minZ: Math.min(...zs) - 2, maxZ: Math.max(...zs) + 2 }];
  })
);

/** Every junction of every road, in order along the road. */
export const EXITS: ReadonlyMap<Road, readonly Exit[]> = (() => {
  const exits = new Map<Road, Exit[]>(ROADS.map((road) => [road, []]));
  ROADS.forEach((a, i) => {
    const one = bounds.get(a.id)!;
    for (const b of ROADS.slice(i + 1)) {
      const other = bounds.get(b.id)!;
      if (one.minX > other.maxX || one.maxX < other.minX || one.minZ > other.maxZ || one.maxZ < other.minZ) continue;
      for (const { x, z, sA, sB } of crossings(a.path, b.path)) {
        const shared = { signalled: isSignalled(a, b, x, z), angle: junctionAngle({ a, b, sA, sB, x, z }), roundabout: roundaboutOf(a, b, x, z), separated: isGradeSeparated(a, b, x, z) };
        exits.get(a)!.push({ s: sA, other: b, sOther: sB, ...shared });
        exits.get(b)!.push({ s: sB, other: a, sOther: sA, ...shared });
      }
    }
  });
  for (const list of exits.values()) list.sort((a, b) => a.s - b.s);
  return exits;
})();

/** The closest junction further along, at least `from` metres ahead. */
export function nextExit(road: Road, s: number, dir: Direction, from = 0): Exit | null {
  let best: Exit | null = null;
  for (const exit of EXITS.get(road) ?? []) {
    const ahead = (exit.s - s) * dir;
    if (ahead >= from && (!best || ahead < (best.s - s) * dir)) best = exit;
  }
  return best;
}

/** Room a car needs past the corner. */
const RUN_OUT = 14;
const RADIUS: Record<'left' | 'right', number> = { right: 6.5, left: 9 };

/** The curve from a lane into another road, or null where the roads do not allow it. */
export function turnInto(from: Route, exit: Exit, dir: Direction): Turn | null {
  const { other, s, sOther, signalled } = exit;
  const a = from.road.path.beside(s, from.offset);
  const heading = { x: a.dx * from.dir, z: a.dz * from.dir };
  // From an underpass only the lane beside the trench leads up to the other road
  if (underpassOn(from.road, s) && from.lane !== from.road.lanes - 1) return null;
  const middle = other.path.beside(sOther, 0);
  const next = { x: middle.dx * dir, z: middle.dz * dir };
  // Merging or turning right back is not a turn
  if (Math.abs(heading.x * next.x + heading.z * next.z) > 0.8) return null;
  const cross = heading.x * next.z - heading.z * next.x;
  const side = cross > 0 ? 'right' : 'left';
  // A planted median or the lack of lights keeps people from turning left across a boulevard
  if (side === 'left' && !signalled && (from.road.medianWidth > 0 || other.medianWidth > 0)) return null;

  const route = routeOn(other, dir, side === 'right' ? other.lanes - 1 : 0);
  const b = other.path.beside(sOther, route.offset);
  const t = ((b.x - a.x) * next.z - (b.z - a.z) * next.x) / cross;
  const corner = { x: a.x + heading.x * t, z: a.z + heading.z * t };
  const start = s + from.dir * (t - RADIUS[side]);
  const end = sOther + dir * ((corner.x - b.x) * next.x + (corner.z - b.z) * next.z + RADIUS[side]);
  if (Math.abs(t) > 30 || start < 0 || start > from.road.path.length) return null;
  if (end < 1 || end > other.path.length - 1 || (dir > 0 ? other.path.length - end : end) < RUN_OUT) return null;
  // Never into a dead end
  if (!other.main && !leadsOn(other, end, dir)) return null;
  return { side, exit, route, from: start, to: end, corner };
}

/** Whether a side street goes on to a junction with another road. */
export const leadsOn = (road: Road, s: number, dir: Direction): boolean => nextExit(road, s, dir, 12) !== null;

/** Metres before and behind the middle of a junction where the way straight across begins and ends. */
const ACROSS = 13;

/** The way across a junction where one street ends and another one goes on, such as 16. Cadde and 1314. Sokak. */
function straightOn(from: Route, exit: Exit): Turn | null {
  const { other, s, sOther, angle } = exit;
  const beyond = from.dir > 0 ? from.road.path.length - s : s;
  const dir: Direction | null = sOther < 3 ? 1 : sOther > other.path.length - 3 ? -1 : null;
  if (beyond > 3 || dir === null || angle > 50 || other.path.length < ACROSS * 2) return null;
  const route = routeOn(other, dir, 0);
  const [start, end] = [s - from.dir * ACROSS, sOther + dir * ACROSS];
  if (!other.main && !leadsOn(other, end, dir)) return null;
  const line = new Path(easeBetween(onLane(from, start), onLane(route, end)));
  return { side: 'straight', exit, route, from: start, to: end, corner: line.at(line.length / 2), line };
}

/** Every way to go on from a lane at a junction, other than following the road. */
export function turnsAt(from: Route, exit: Exit): Turn[] {
  if (exit.roundabout) return roundaboutTurns(from, exit, exit.roundabout);
  // More than two streets can meet in one place
  const here = (EXITS.get(from.road) ?? []).filter((candidate) => Math.abs(candidate.s - exit.s) < 3);
  return here.flatMap((each) => [...([1, -1] as const).flatMap((dir) => turnInto(from, each, dir) ?? []), ...[straightOn(from, each) ?? []].flat()]);
}
