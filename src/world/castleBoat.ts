/** The boat between the beach of Kızkalesi and the castle in the sea. No Three.js here. */
import { landmarks, villages } from '../data/city';
import { landmarkPosition } from './layout';
import { toLocal, toWorld } from './plots';
import { COAST } from './roadNetwork';
import type { Arrival, Portal } from './rooftop';

const AT = landmarkPosition('kizkalesi');
const [, , MAX_X, MAX_Z] = landmarks.kizkalesi.plot;
/** The islet is an ellipse that fills its plot; the rocks slope down to the water along the last metres. */
export const ISLET = { radiusX: MAX_X, radiusZ: MAX_Z, shore: 0.93, height: 0.9 };
const TOUCH = 1.45;

const { beach, island, landing } = villages.beach.boat;
/** The jetty starts at the edge of the water, across from this station of the shore. */
export const BOAT_STATION = COAST.project(beach.x, beach.z).s;
/** The icons of the boat, on both sides of the water. */
export const BOAT_FROM_BEACH: Portal = { ...COAST.beside(BOAT_STATION, -5), y: 0 };
export const BOAT_FROM_ISLET: Portal = { ...toWorld(AT, island[0], island[1]), y: ISLET.height };

const inland = COAST.beside(BOAT_STATION, -10);
/** Someone who has landed looks at the castle, or at the town. */
const ON_ISLET: Arrival = { ...toWorld(AT, landing[0], landing[1]), y: ISLET.height, yaw: AT.rotY + Math.PI };
const ON_BEACH: Arrival = { x: inland.x, z: inland.z, y: 0, yaw: Math.atan2(inland.x - BOAT_FROM_BEACH.x, inland.z - BOAT_FROM_BEACH.z) };

/** Share of the way from the middle of the islet to its edge. */
export function isletReach(x: number, z: number): number {
  const local = toLocal(AT, x, z);
  return Math.hypot(local.x / ISLET.radiusX, local.z / ISLET.radiusZ);
}

/** Height of the islet, or null in the water around it. */
export const isletHeightAt = (x: number, z: number): number | null => (isletReach(x, z) <= 1 ? ISLET.height : null);

/** Where someone who touches one of the two icons is taken. */
export function takeBoat({ x, y, z }: Portal): Arrival | null {
  const touches = (portal: Portal): boolean => Math.abs(portal.y - y) < 2 && Math.hypot(portal.x - x, portal.z - z) < TOUCH;
  if (touches(BOAT_FROM_BEACH)) return ON_ISLET;
  if (touches(BOAT_FROM_ISLET)) return ON_BEACH;
  return null;
}
