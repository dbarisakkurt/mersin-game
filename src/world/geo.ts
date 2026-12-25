/**
 * From latitude / longitude to game coordinates. Shared by the game, the tests
 * and `scripts/import-osm.mjs`, so it must stay free of other imports.
 *
 * Distances between places are a third of the real ones, while buildings,
 * roads and vehicles keep their real size. +X is east and +Z is south.
 */
export type Point = readonly [x: number, z: number];

/** Near Muğdat Camii. */
export const ORIGIN = { lat: 36.785, lon: 34.6014 };
/** Real metres per game metre. */
export const MAP_SCALE = 3;

const METRES_PER_LAT = 110950;
const METRES_PER_LON = 111320 * Math.cos((ORIGIN.lat * Math.PI) / 180);

/**
 * The historic centre packs six landmarks into 400 real metres, which is too
 * little room for real-size buildings at 1:3. Everything around Cumhuriyet
 * Meydanı, streets and coast included, is spread out from this point; the
 * effect fades within a few hundred metres and never changes what is next to
 * what.
 */
const OLD_CENTRE = { x: 715, z: -345, stretch: 0.9, radius: 170 };

export function spreadOldCentre([x, z]: Point): Point {
  const dx = x - OLD_CENTRE.x;
  const dz = z - OLD_CENTRE.z;
  const factor = 1 + OLD_CENTRE.stretch * Math.exp(-(dx * dx + dz * dz) / OLD_CENTRE.radius ** 2);
  return [OLD_CENTRE.x + dx * factor, OLD_CENTRE.z + dz * factor];
}

/** Game position of a point given in real metres from the origin. */
export function fromMetres(east: number, south: number): Point {
  return spreadOldCentre([east / MAP_SCALE, south / MAP_SCALE]);
}

export function project(lat: number, lon: number): Point {
  return fromMetres((lon - ORIGIN.lon) * METRES_PER_LON, -(lat - ORIGIN.lat) * METRES_PER_LAT);
}
