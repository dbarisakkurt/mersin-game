/** Where things stand on a `pedestrianStreet`, whose ends are at ±Z. No Three.js here. */
export const STREET_BENCH = { x: 3, height: 0.5, places: [-4.6, 2.4] } as const;
/** Tubs with an orange tree, in line with the benches. */
export const STREET_TREES = { x: 3, places: [-8, -1.1] } as const;
export const STREET_LAMPS = { x: -4.7, places: [-6.5, 2.5] } as const;
/** Close enough together that no car gets through. */
export const BOLLARD_STEP = 1.65;
