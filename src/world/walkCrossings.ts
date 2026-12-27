/** Where pavements meet the asphalt of other roads, measured along the pavement itself. No Three.js here. */
import { TRAFFIC_SIGNALS, type SignalAxis } from './layout';
import { onRoad, type Road } from './roadNetwork';

/** Where a pavement crosses a road with traffic lights: the metres along its road from kerb to kerb. */
export interface PedCrossing {
  from: number;
  to: number;
  waitFor: SignalAxis;
  offset: number;
}

export interface Pavement {
  from: number;
  to: number;
  crossings: PedCrossing[];
}

const STEP = 0.5;
/** Metres on either side of a junction in which its kerbs are looked for. */
const REACH = 60;
/** People turn round this far from the kerb, so that the friends behind them stay off the road as well. */
const KERB = 1.5;
/** A crossing that is longer than the road is wide by this factor runs along a merging road, and nobody walks there. */
const LONGEST = 1.5;
const SHORTEST_WALK = 10;

/** Every crossing with lights of the line `offset` metres beside `road`, however slanted the roads meet. */
function crossingsAlong(road: Road, offset: number): Array<PedCrossing & { walkable: boolean }> {
  return TRAFFIC_SIGNALS.flatMap(({ a, b, sA, sB, offset: phase }) => {
    if (road !== a && road !== b) return [];
    const [middle, other, waitFor] = road === a ? [sA, b, 'b' as const] : [sB, a, 'a' as const];
    const found: Array<PedCrossing & { walkable: boolean }> = [];
    let from: number | null = null;
    const end = Math.min(road.path.length, middle + REACH);
    for (let s = Math.max(0, middle - REACH); s <= end + STEP; s += STEP) {
      const { x, z } = road.path.beside(s, offset);
      const on = s <= end && other.path.project(x, z).distance < other.width / 2;
      if (on) from ??= s;
      else if (from !== null) {
        found.push({ from, to: s, waitFor, offset: phase, walkable: s - from < other.width * LONGEST });
        from = null;
      }
    }
    return found;
  });
}

/**
 * The parts of a stretch of pavement where people walk. They end at the kerb of a road
 * that the pavement runs into, and leave out where two roads merge.
 */
export function pavementsBeside(road: Road, offset: number, start: number, end: number): Pavement[] {
  const crossings = crossingsAlong(road, offset);
  const blocked = crossings.filter(({ walkable }) => !walkable).sort((a, b) => a.from - b.from);
  const marks = [start, ...blocked.flatMap(({ from, to }) => [from - KERB, to + KERB]), end];
  const inRoad = (s: number): boolean => {
    const { x, z } = road.path.beside(s, offset);
    return onRoad(x, z, KERB, road);
  };
  return marks.flatMap((mark, i): Pavement[] => {
    if (i % 2 === 1) return [];
    let from = mark;
    let to = marks[i + 1];
    while (from < to && inRoad(from)) from += STEP;
    while (to > from && inRoad(to)) to -= STEP;
    return to - from > SHORTEST_WALK ? [{ from, to, crossings: crossings.filter((c) => c.walkable && c.from > from && c.to < to) }] : [];
  });
}
