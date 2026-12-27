/** Cars left along the kerbs of the side streets. No Three.js here. */
import { sites } from '../data/city';
import { seeded } from './cityBlocks';
import { nearCrosswalk } from './crosswalks';
import { OPEN_GROUNDS, type Position } from './layout';
import { plotContains } from './plots';
import { MAIN_ROADS, onRoad, RIVER, ROADS } from './roadNetwork';

const SPACING = 26;
/** Utility poles stand on the left-hand kerb of the side streets, this far apart. */
export const POLE_START = 8;
export const POLE_STEP = 36;

const walkways = new Set(sites.flatMap(({ id, type }) => (type === 'pedestrianStreet' ? [id] : [])));
const DRIVES = OPEN_GROUNDS.filter(({ id }) => !walkways.has(id));
const WALKWAY_ENDS = OPEN_GROUNDS.filter(({ id }) => walkways.has(id));
/** Whether a car would stand across the end of a pedestrian street. */
export const blocksWalkway = ({ x, z }: Position): boolean => WALKWAY_ENDS.some((plot) => plotContains(plot, x, z));

/** Drivers may not park on a crossing or right beside it. */
const isFree = ({ x, z }: Position): boolean => !nearCrosswalk(x, z, 4) && !DRIVES.some((plot) => plotContains(plot, x, z));

/** The side streets, by the number that decides where cars stand. One that has grown into an avenue keeps its number. */
const NUMBERED = ROADS.filter((road) => (!road.main || road.replaceHouses) && road.width >= 8);

/** Always the same spots, on the right-hand side and clear of junctions and bridges. */
export const streetParking = (): Position[] => kerbSpots().filter((spot) => !blocksWalkway(spot));

/** The same with those that block a pedestrian street: the look of every parked car depends on its place in this list. */
export function kerbSpots(): Position[] {
  return NUMBERED.flatMap((road, index) => {
    if (road.main) return [];
    const spots: Position[] = [];
    for (let s = 16, i = 0; s < road.path.length - 16; s += SPACING, i++) {
      if (seeded(index * 31 + i) > 0.45) continue;
      const { x, z, dx, dz } = road.path.beside(s, road.width / 2 - 1.1);
      // In a bend the nose or the tail would stick out into the lane
      const straight = [-4.5, -2, 0, 2, 4.5].every(
        (along) => road.path.project(x + dx * along, z + dz * along).distance > road.width / 2 - 1.13
      );
      if (!straight) continue;
      if (onRoad(x, z, 6, road) || RIVER.project(x, z).distance < 16) continue;
      if (MAIN_ROADS.some((main) => main.path.project(x, z).distance < main.width / 2 + main.walk + 4)) continue;
      spots.push({ x, z, rotY: Math.atan2(dx, dz) });
    }
    return spots.filter(isFree);
  });
}

/** Cars left with two wheels on the left-hand pavement, halfway between two poles. */
export function pavementParking(): Position[] {
  return NUMBERED.flatMap((road, index) => {
    if (road.main) return [];
    const spots: Position[] = [];
    for (let s = POLE_START + POLE_STEP / 2, i = 0; s < road.path.length - 14; s += POLE_STEP, i++) {
      if (seeded(index * 17 + i + 0.4) > 0.24) continue;
      // The refuse containers stand on the same side
      if (Math.abs((s - 24) % 140) < 5 || (s - 24) % 140 > 135) continue;
      const { x, z, dx, dz } = road.path.beside(s, -(road.width / 2 + 0.15));
      const straight = [-2.4, 0, 2.4].every((along) => road.path.project(x + dx * along, z + dz * along).distance > road.width / 2 + 0.05);
      if (!straight || onRoad(x, z, 7, road) || RIVER.project(x, z).distance < 18) continue;
      spots.push({ x, z, rotY: Math.atan2(-dx, -dz) + (seeded(index + i * 3) - 0.5) * 0.08 });
    }
    return spots.filter(isFree);
  });
}
