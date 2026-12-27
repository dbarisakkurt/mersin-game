/** Footbridges over a boulevard: where they stand and how high one walks on them. No Three.js here. */
import { junctions } from '../data/city';
import { toLocal } from './plots';
import { roadById } from './roadNetwork';

/** Height of the walkway above the street. */
export const DECK_HEIGHT = 5.6;
export const DECK_HALF_WIDTH = 1.5;
export const STEPS = 28;
export const STEP_RUN = 0.36;
/** Length of a flight of stairs on the ground. */
export const FLIGHT = STEPS * STEP_RUN;
export const STAIR_WIDTH = 2.3;
/** Someone higher than this is on the bridge, not on the street below it. */
export const UPPER_LEVEL = 3;
/** The highest step that can be taken at once. */
const STEP_UP = 1.2;

/**
 * Local x runs along the road and local z to the right of it. On the right the
 * stairs go down forwards from the bridge, on the left backwards.
 */
export interface Overpass {
  id: string;
  text: string;
  /** Who said it, written below the text. */
  by?: string;
  x: number;
  z: number;
  rotY: number;
  /** Edges of the stairs, metres from the middle of the road. */
  inner: number;
  outer: number;
}

export const OVERPASSES: readonly Overpass[] = junctions.overpasses.map(({ id, text, by, road: roadId, x: nearX, z: nearZ }) => {
  const road = roadById(roadId);
  const { x, z, dx, dz } = road.path.beside(road.path.project(nearX, nearZ).s, 0);
  const inner = road.width / 2 + 0.7;
  return { id, text, by, x, z, rotY: Math.atan2(-dz, dx), inner, outer: inner + STAIR_WIDTH };
});

/** Whether something at street level is, or would be, in the way of a footbridge; `margin` is measured along the road. */
export const nearOverpass = (x: number, z: number, margin = 1.5): boolean =>
  OVERPASSES.some((bridge) => {
    const local = toLocal(bridge, x, z);
    return Math.abs(local.x) < DECK_HALF_WIDTH + FLIGHT + margin && Math.abs(local.z) < bridge.outer + 1;
  });

/** Height of the stairs or the walkway for someone at height `y`, or null beside and below them. */
export function overpassHeight(x: number, z: number, y: number): number | null {
  for (const bridge of OVERPASSES) {
    const local = toLocal(bridge, x, z);
    const across = Math.abs(local.z);
    if (across > bridge.outer) continue;
    if (Math.abs(local.x) <= DECK_HALF_WIDTH) return y > UPPER_LEVEL ? DECK_HEIGHT : null;
    const down = Math.sign(local.z) * local.x - DECK_HALF_WIDTH;
    if (across < bridge.inner || down < 0 || down > FLIGHT) continue;
    const height = DECK_HEIGHT * (1 - down / FLIGHT);
    return height < y + STEP_UP ? height : null;
  }
  return null;
}
