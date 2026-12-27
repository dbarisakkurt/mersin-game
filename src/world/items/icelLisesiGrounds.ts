/** Where things are on the grounds of İçel Anadolu Lisesi, relative to the school. +Z is the street, -Z the sea. No Three.js here. */

/** Rectangle on the ground, from corner to corner. */
export interface GroundRect {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

/** The street side of the grounds; they reach from here towards the sea. */
export const FRONT = 41;

/** The three staggered wings of the school: middle and size. */
export const WINGS = [
  { x: -21, z: 2, width: 40, depth: 15 },
  { x: 18, z: 9, width: 42, depth: 15 },
  { x: -2, z: -3, width: 18, depth: 14 },
] as const;

/** Football pitch with one goal at the sea and one at the school; `length` is its fenced length. */
export const PITCH = { x: -28, z: -28.3, rotY: -Math.PI / 2, length: 40 } as const;
/** Sports hall with the basketball court, one hoop at the sea and one at the school. */
export const HALL = { x: 4, z: -31.6, width: 20.4, depth: 33.2 } as const;
export const CANTEEN = { x: 32, z: -16.5, width: 24, depth: 8 } as const;

/** Paved ground. Pieces touch each other and end at the walls, never under them. */
export const PATHS: readonly GroundRect[] = [
  // Yard, and the way from there to the entrance
  { minX: -44.2, maxX: 20, minZ: 16.6, maxZ: FRONT },
  { minX: -14, maxX: -3.2, minZ: 9.6, maxZ: 16.6 },
  // Garden: along the front of the school, with a loop back to the yard
  { minX: 20, maxX: 43.1, minZ: 17.7, maxZ: 19.5 },
  { minX: 35.1, maxX: 36.9, minZ: 19.5, maxZ: 28.9 },
  { minX: 20, maxX: 35.1, minZ: 27.1, maxZ: 28.9 },
  // Around both ends of the school
  { minX: -44.2, maxX: -42.4, minZ: -8, maxZ: 16.6 },
  { minX: 41.3, maxX: 43.1, minZ: -12.4, maxZ: 17.7 },
  // Behind the school, to the canteen
  { minX: -42.4, maxX: -13.6, minZ: -8, maxZ: -6 },
  { minX: -13.6, maxX: -11.3, minZ: -10.3, maxZ: -6 },
  { minX: -13.6, maxX: 20, minZ: -14.9, maxZ: -10.3 },
  { minX: 20, maxX: 41.3, minZ: -12.4, maxZ: -10.3 },
  // Between the pitch and the hall, and to the tables behind the canteen
  { minX: -13.6, maxX: -9.8, minZ: -48.2, maxZ: -14.9 },
  { minX: 15.4, maxX: 19.4, minZ: -33, maxZ: -14.9 },
  { minX: 19.4, maxX: 45.8, minZ: -33, maxZ: -20.6 },
];
