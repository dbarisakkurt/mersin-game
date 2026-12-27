/** Ground plan of the pavement in front of a pub, shared by the furniture and its guests. Metres in front of the wall. No Three.js here. */

/** Barrels that serve as high tables, with bar stools on both sides. */
export const PUB_BARRELS = { spacing: 3.3, from: 2.7 } as const;
export const PUB_STOOL = { beside: 0.82, height: 0.74 } as const;
/** The door is right of the middle, seen from the street; no barrel stands in the way. */
export const PUB_DOOR = { x: 2, width: 1.9 } as const;

/** Middle of every barrel along the front of a pub `width` metres wide. The door to the flats is at the left end. */
export function pubBarrels(width: number): number[] {
  const { spacing } = PUB_BARRELS;
  const spots: number[] = [];
  for (let x = PUB_DOOR.x + spacing * 0.78; x < width / 2 - 1.9; x += spacing) spots.push(x);
  for (let x = PUB_DOOR.x - spacing * 0.78; x > -width / 2 + 3.4; x -= spacing) spots.push(x);
  return spots.sort((a, b) => a - b);
}
