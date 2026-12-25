/** Boulevards that dive below another one, "battı-çıktı" in Turkish. No Three.js here. */
import { junctions } from '../data/city';
import { crossings } from './path';
import { roadById, type Road } from './roadNetwork';
import { LANE_WIDTH } from './lanes';

/** Room on each side of the trench for its wall, between the lanes below and the slip lane beside it. */
export const WALL = 0.4;
/** Anything lower than this is on the road below, not on the bridge. */
const LOWER_LEVEL = -2.4;

export interface Underpass {
  id: string;
  /** As written on the bridge. */
  name: string;
  under: Road;
  over: Road;
  /** Where the roads cross, and the direction of each. The lower road is straight here. */
  x: number;
  z: number;
  dx: number;
  dz: number;
  overDx: number;
  overDz: number;
  sUnder: number;
  sOver: number;
  depth: number;
  /** Half the length of the level part, and of the whole trench. */
  flat: number;
  reach: number;
  /** From the middle of the lower road to the wall. */
  halfWidth: number;
  /** From the middle of the upper road to the edge of the bridge. */
  halfDeck: number;
}

export const UNDERPASSES: readonly Underpass[] = junctions.underpasses.map(({ id, name, under: underId, over: overId, x: nearX, z: nearZ, depth, flat, ramp }) => {
  const under = roadById(underId);
  const over = roadById(overId);
  const [middle] = crossings(under.path, over.path).sort((a, b) => Math.hypot(a.x - nearX, a.z - nearZ) - Math.hypot(b.x - nearX, b.z - nearZ));
  if (!middle) throw new Error(`The roads of underpass "${id}" do not cross.`);
  const { dx, dz } = under.path.at(middle.sA);
  const [before, after] = [over.path.at(middle.sB - 20), over.path.at(middle.sB + 20)];
  const chord = Math.hypot(after.x - before.x, after.z - before.z);
  return {
    id, name, under, over, x: middle.x, z: middle.z, dx, dz, overDx: (after.x - before.x) / chord, overDz: (after.z - before.z) / chord,
    sUnder: middle.sA, sOver: middle.sB, depth, flat, reach: flat + ramp,
    halfWidth: under.medianWidth / 2 + LANE_WIDTH * (under.lanes - 1) + 0.15, halfDeck: over.width / 2 + over.walk + 0.6,
  };
});

/** Metres along and to the right of the lower road, seen from the crossing. */
export function underpassFrame({ x, z, dx, dz }: Underpass, px: number, pz: number): { along: number; across: number } {
  return { along: (px - x) * dx + (pz - z) * dz, across: (pz - z) * dx - (px - x) * dz };
}

/** Metres from the edge of the bridge that carries the upper road; negative on or under it. */
export const deckDistance = ({ x, z, overDx, overDz, halfDeck }: Underpass, px: number, pz: number): number =>
  Math.abs((pz - z) * overDx - (px - x) * overDz) - halfDeck;

/** Whether a point is on, or under, that bridge. */
export const isBelowDeck = (underpass: Underpass, px: number, pz: number): boolean => deckDistance(underpass, px, pz) < 0;

/** Height of the lower road, `along` metres from the crossing. */
export function floorHeight({ depth, flat, reach }: Underpass, along: number): number {
  const t = Math.min(1, Math.max(0, (reach - Math.abs(along)) / (reach - flat)));
  return -depth * t * t * (3 - 2 * t);
}

/** The trench at a point, if there is one. */
export function trenchAt(x: number, z: number): { underpass: Underpass; along: number; across: number } | null {
  for (const underpass of UNDERPASSES) {
    const { along, across } = underpassFrame(underpass, x, z);
    if (Math.abs(along) < underpass.reach && Math.abs(across) < underpass.halfWidth) return { underpass, along, across };
  }
  return null;
}

/** Whether something at height `y` is on the road below the bridge. */
export const isLowerLevel = (y: number): boolean => y < LOWER_LEVEL;

/** Height of the road for someone who is now at height `y`: on the bridge or below it; 0 outside the trench. */
export function trenchHeight(x: number, z: number, y = 0): number {
  const trench = trenchAt(x, z);
  if (!trench) return 0;
  if (isBelowDeck(trench.underpass, x, z) && !isLowerLevel(y)) return 0;
  return floorHeight(trench.underpass, trench.along);
}

/** The underpass a road dives into, `s` metres along it; `margin` metres more at both ends. */
export function underpassOn(road: Road, s: number, margin = 0): Underpass | null {
  return UNDERPASSES.find(({ under, sUnder, reach }) => under === road && Math.abs(s - sUnder) < reach + margin) ?? null;
}

/** Height of the lane `offset` metres to the right of a road: the outer lane stays up beside the trench. */
export function laneHeight(road: Road, s: number, offset: number): number {
  const underpass = underpassOn(road, s);
  return underpass && Math.abs(offset) < underpass.halfWidth ? floorHeight(underpass, s - underpass.sUnder) : 0;
}

/** Whether the traffic of two roads passes at different heights where they cross. */
export const isGradeSeparated = (a: Road, b: Road, x: number, z: number): boolean =>
  UNDERPASSES.some((it) => ((it.under === a && it.over === b) || (it.under === b && it.over === a)) && Math.hypot(it.x - x, it.z - z) < 5);
