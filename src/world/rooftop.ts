/** The roof of Metropol, which visitors reach from an icon at the street. No Three.js here. */
import { landmarks } from '../data/city';
import type { BoxCollider } from '../types';
import { landmarkPosition } from './layout';
import { toLocal, toWorld } from './plots';

/** How far the corners of the tower are cut off. */
const CUT = 2.4;
/** The icons have to be reached at about this height. */
const LEVEL = 6;
/** Distance at which an icon is touched, for someone of ordinary width. */
const TOUCH = 1.45;

const { width, depth, height, rooftop } = landmarks.metropol;
const AT = landmarkPosition('metropol');
const RADIANS = Math.PI / 180;

export const ROOF_HEIGHT = height;
/** Below this the walls of the tower are solid; above it only what stands on the roof. */
export const ROOF_LEVEL = height - LEVEL;

export interface Portal {
  x: number;
  y: number;
  z: number;
}

export interface Arrival extends Portal {
  yaw: number;
}

const spot = ([x, z]: number[], y: number): Portal => ({ ...toWorld(AT, x, z), y });

/** The icon at the street and the one on the roof. */
export const ROOF_ENTRANCE: Portal = spot(rooftop.entrance, 0);
export const ROOF_EXIT: Portal = spot(rooftop.exit, height);

const ON_ROOF: Arrival = { ...spot(rooftop.arrival, height), yaw: rooftop.faceDeg * RADIANS };
const AT_STREET: Arrival = { ...spot(rooftop.outside, 0), yaw: AT.rotY };

/** Corners of the tower around its middle. */
export function towerOutline(w: number, d: number): Array<[x: number, z: number]> {
  const [hw, hd] = [w / 2, d / 2];
  return [
    [-hw + CUT, hd], [hw - CUT, hd], [hw, hd - CUT], [hw, -hd + CUT],
    [hw - CUT, -hd], [-hw + CUT, -hd], [-hw, -hd + CUT], [-hw, hd - CUT],
  ];
}

/** Whether someone at this height is up there. */
export const isRoofLevel = (y: number): boolean => y > ROOF_LEVEL;

/** Height of the roof for someone standing on it, or null. */
export function rooftopHeightAt(x: number, z: number, y: number): number | null {
  if (!isRoofLevel(y)) return null;
  const local = toLocal(AT, x, z);
  return Math.abs(local.x) <= width / 2 && Math.abs(local.z) <= depth / 2 ? height : null;
}

/** Walls around the roof, relative to the tower. They have no top, so nobody can jump over them. */
export function roofBarriers(w: number, d: number): BoxCollider[] {
  const outline = towerOutline(w, d);
  return outline.map(([ax, az], i) => {
    const [bx, bz] = outline[(i + 1) % outline.length];
    const [x, z] = [(ax + bx) / 2, (az + bz) / 2];
    const half = Math.hypot(bx - ax, bz - az) / 2 + 0.4;
    return { minX: x - half, maxX: x + half, minZ: z - 0.6, maxZ: z + 0.6, rotY: -Math.atan2(bz - az, bx - ax), minY: ROOF_LEVEL, label: 'roof barrier' };
  });
}

/** Where someone who touches one of the two icons is taken. */
export function takeElevator({ x, y, z }: { x: number; y: number; z: number }): Arrival | null {
  const touches = (portal: Portal): boolean => Math.abs(portal.y - y) < LEVEL && Math.hypot(portal.x - x, portal.z - z) < TOUCH;
  if (touches(ROOF_ENTRANCE)) return ON_ROOF;
  if (touches(ROOF_EXIT)) return AT_STREET;
  return null;
}
