/** The ways through a roundabout, as lines to drive along. No Three.js here. */
import type { Point } from './geo';
import { routeOn, type Direction, type Exit, type Route, type Turn, type TurnSide } from './junctions';
import { Path, type PathPoint } from './path';
import { roadById } from './roadNetwork';
import { arc, sweepBetween, type Roundabout } from './roundabout';

/** Cars leave their lane this far before the outer kerb of the ring, and are back on one as far behind it. */
const RUN_UP = 3;
/** Distance between cars driving round side by side. */
const LANE = 3.8;
/** Share of the ring used to swing in, and to swing out again; in radians. */
const SWING = 0.42;

/** A smooth curve from one point and direction to another. */
export function easeBetween(from: PathPoint, to: PathPoint, parts = 10): Point[] {
  const pull = Math.hypot(to.x - from.x, to.z - from.z);
  return Array.from({ length: parts + 1 }, (_, i): Point => {
    const t = i / parts;
    const [a, b, c, d] = [2 * t ** 3 - 3 * t ** 2 + 1, (t ** 3 - 2 * t ** 2 + t) * pull, -2 * t ** 3 + 3 * t ** 2, (t ** 3 - t ** 2) * pull];
    return [a * from.x + b * from.dx + c * to.x + d * to.dx, a * from.z + b * from.dz + c * to.z + d * to.dz];
  });
}

/** A spot on a lane, looking in driving direction. */
export function onLane({ road, dir, offset }: Route, s: number): PathPoint {
  const { x, z, dx, dz } = road.path.beside(s, offset);
  return { x, z, dx: dx * dir, dz: dz * dir };
}

/** Every way out from the lane one is in; one never drives back where one came from. */
export function roundaboutTurns(from: Route, exit: Exit, ring: Roundabout): Turn[] {
  const entry = ring.arms.find(({ road, dir }) => road === from.road.id && dir === -from.dir);
  if (!entry) return [];
  const ways = ring.arms.filter((arm) => arm !== entry).sort((a, b) => sweepBetween(entry.angle, a.angle) - sweepBetween(entry.angle, b.angle));
  return ways.flatMap((arm, i): Turn[] => {
    const road = roadById(arm.road);
    const side: TurnSide = road === from.road ? 'straight' : i === 0 ? 'right' : 'left';
    if (from.lane !== (side === 'straight' ? from.lane : side === 'right' ? from.road.lanes - 1 : 0)) return [];
    const dir: Direction = arm.dir;
    const route = routeOn(road, dir, side === 'straight' ? from.lane : side === 'right' ? road.lanes - 1 : 0);
    const radius = ring.radius + LANE * (side === 'right' ? 1 : side === 'left' ? -1 : from.lane - (from.road.lanes - 1) / 2);

    const reach = ring.outer + RUN_UP;
    const start = exit.s - from.dir * reach;
    const end = road.path.project(ring.x, ring.z).s + dir * reach;
    const [first, last] = [onLane(from, start), onLane(route, end)];
    const angleOf = ({ x, z }: PathPoint): number => Math.atan2(z - ring.z, x - ring.x);
    const sweep = sweepBetween(angleOf(first), angleOf(last));
    const swing = Math.min(SWING, sweep * 0.4);
    const round = arc(ring, radius, angleOf(first) - swing, sweep - swing * 2);
    const heading = (angle: number): Pick<PathPoint, 'dx' | 'dz'> => ({ dx: Math.sin(angle), dz: -Math.cos(angle) });
    const at = ([x, z]: Point): PathPoint => ({ x, z, ...heading(Math.atan2(z - ring.z, x - ring.x)) });
    const points = [...easeBetween(first, at(round[0])), ...round.slice(1, -1), ...easeBetween(at(round[round.length - 1]), last)];
    return [{ side, exit, route, from: start, to: end, corner: { x: ring.x, z: ring.z }, line: new Path(points) }];
  });
}
