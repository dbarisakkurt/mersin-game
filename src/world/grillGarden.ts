/** Ground plan of the "kendin pişir kendin ye" restaurant of Çamlıyayla, seen from the middle of its plot with the street at +Z. No Three.js here. */

export const GRILL_PLOT = { width: 26, depth: 11 } as const;
/** The house stands on the left, level with the front of the plot. */
export const GRILL_HOUSE = { x: -7, z: 0.75, width: 11.5, depth: 9.5 } as const;
/** The fenced garden beside it, with a gate in the middle of its front. */
export const GRILL_GARDEN = { minX: 0.2, maxX: 12.7, minZ: -5.2, maxZ: 5.2, gate: 2.4 } as const;
/** Middle of the long tables, which run along X; benches stand on both sides. */
export const GRILL_TABLES: ReadonlyArray<{ x: number; z: number }> = [
  { x: 2.6, z: 2.4 }, { x: 8.9, z: 2.4 }, { x: 2.6, z: -1.8 }, { x: 8.9, z: -1.8 },
];
/** From the middle of a table to the benches and to its own charcoal grill. */
export const GRILL_BENCH = { z: 0.78, height: 0.45 } as const;
export const GRILL_OFFSET = 1.95;
