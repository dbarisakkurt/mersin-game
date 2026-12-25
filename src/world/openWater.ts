/** Where there is water and nothing to stand on. No Three.js here. */
import { props } from '../data/city';
import { resolvePlacement } from './layout';
import { toLocal } from './plots';
import { FOOTBRIDGES } from './riverMouth';
import { COAST, RIVER, RIVER_WIDTH, roadsNear } from './roadNetwork';

/** Whether a point is on a road, its pavement or a path of the corniche, all of which bridge the river. */
export function isBridged(x: number, z: number, margin = 0): boolean {
  for (const road of roadsNear(x, z)) {
    if (road.path.project(x, z).distance < road.width / 2 + road.walk + margin) return true;
  }
  const inland = -COAST.project(x, z).offset;
  return FOOTBRIDGES.some(([from, to]) => inland > from - 0.5 - margin && inland < to + margin);
}

/** A car that scrapes along a railing is still on the bridge. */
const RAILING = 1.2;
const PIERS = props.piers.map((pier) => ({ ...resolvePlacement(pier), length: pier.length, width: pier.width }));

/** Whether a car whose middle is at this point has fallen into the sea or the river. */
export function isOpenWater(x: number, z: number): boolean {
  if (COAST.project(x, z).offset > 0.8) {
    return !PIERS.some((pier) => {
      const local = toLocal(pier, x, z);
      return Math.abs(local.x) < pier.width / 2 + 2.2 && local.z > -3 && local.z < pier.length + 1;
    });
  }
  return RIVER.project(x, z).distance < RIVER_WIDTH / 2 - 0.4 && !isBridged(x, z, RAILING);
}
