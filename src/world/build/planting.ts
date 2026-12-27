import { props, villages } from '../../data/city';
import type { TreeRowId } from '../../data/city/types';
import { nearCrosswalk } from '../crosswalks';
import { CORNICHE_STRIPS, landmarkPosition, OPEN_GROUNDS, resolvePlacement, SITE_PLOTS } from '../layout';
import { buildTree } from '../props';
import { nearOverpass } from '../overpass';
import { plotContains, toLocal } from '../plots';
import { COAST, MAIN_ROADS, onRoad, RIVER, RIVER_WIDTH, ROADS } from '../roadNetwork';
import { nearTrafficSign } from '../trafficSigns';
import type { TreeSpecies } from '../trees';
import { VILLAGE_HOUSES } from '../villages';
import { cornicheIsClear } from './coast';
import type { CityContext } from './place';
import { BRIDGES, MEDIANS, stretches } from './roads';

/** Species taking turns along a row; `index` may be any number. */
export function pickSpecies(row: TreeRowId, index: number): TreeSpecies {
  const species = props.treeRows[row];
  return species[Math.abs(Math.floor(index)) % species.length];
}

/** What is built on the lawn of the seafront: distance along the shore and half the width to keep free. */
const CORNICHE_CLEARINGS: ReadonlyArray<readonly [s: number, half: number]> = [...(
  [
    [props.teaGardens, 14], [props.outdoorGyms, 11], [props.billboards, 5], [props.fountains, 7], [props.picnicTables, 4],
    [props.publicToilets, 6], [props.infoBoards, 3], [props.tennisCourts, 22], [props.basketballCourts, 18], [props.playgrounds, 17], [props.bikeRacks, 9],
  ] as const
).flatMap(([items, half]) =>
  items.filter(({ on }) => on === 'coast').map((item) => {
    const { x, z } = resolvePlacement(item);
    return [COAST.project(x, z).s, half] as const;
  })
), ...SITE_PLOTS.flatMap(({ x, z, width }) => {
  const { s, distance } = COAST.project(x, z);
  return distance < 30 ? [[s, width / 2] as const] : [];
})];
const SQUARE = (() => {
  const { x, z } = landmarkPosition('barisMeydani');
  return COAST.project(x, z).s;
})();

/** Whether nothing is built on the lawn of the seafront `s` metres along the shore. */
export const isClearLawn = (s: number): boolean =>
  cornicheIsClear(s, 5) && CORNICHE_CLEARINGS.every(([at, half]) => Math.abs(s - at) > half + 1.5) && Math.abs(s - SQUARE) > 27;

const VILLAGE_SHOPS = VILLAGE_HOUSES.filter(({ named }) => named);
/** Whether a tree would hide the sign of a shop or hotel in the villages. */
const hidesVillageShop = (x: number, z: number): boolean =>
  VILLAGE_SHOPS.some((shop) => {
    const local = toLocal(shop, x, z);
    return Math.abs(local.x) < shop.width / 2 + 1 && local.z > 0 && local.z < shop.depth / 2 + 12;
  });

/** Whether a tree at the kerb would stand in front of a street seller in the villages. */
const VILLAGE_ROADS = new Set(villages.villages.flatMap(({ roads }) => roads));
const VILLAGE_STANDS = props.foodStands.filter(({ on }) => on !== undefined && VILLAGE_ROADS.has(on)).map(resolvePlacement);
const hidesStand = (x: number, z: number): boolean => VILLAGE_STANDS.some((stand) => Math.hypot(stand.x - x, stand.z - z) < 7);

/** Trees in the medians, along the avenues and side streets, and in the seafront park. */
export function plantTrees({ scene, colliders }: CityContext): void {
  const plant = (species: TreeSpecies, x: number, z: number, y = 0): void => {
    if (RIVER.project(x, z).distance < RIVER_WIDTH / 2 + 2) return;
    scene.add(buildTree(species, x, y, z, { colliders }));
  };
  for (const { road, from, to } of MEDIANS) {
    const row = road.id === 'menderes' ? 'sahilMedian' : 'gmkMedian';
    for (let s = from + 6, i = 0; s < to - 4; s += 25, i++) {
      if (BRIDGES.some((bridge) => bridge.road === road && Math.abs(bridge.s - s) < 16)) continue;
      const { x, z } = road.path.at(s);
      // Trees would hide the lettering on a footbridge
      if (nearOverpass(x, z, 12) || nearCrosswalk(x, z, 1.5)) continue;
      plant(pickSpecies(row, i), x, z, 0.2);
    }
  }
  const planted = new Set([...MAIN_ROADS.filter((road) => road.medianWidth === 0), ...ROADS.filter((road) => !road.main)]);
  for (const road of planted) {
    const gap = road.main ? 22 : 46;
    for (const side of [-1, 1]) {
      const offset = side * (road.width / 2 + 0.9);
      for (const [from, to] of stretches(road, offset, (x, z) => !onRoad(x, z, 2.5, road))) {
        for (let s = from + 9 + (side > 0 ? gap / 2 : 0), i = 0; s < to - 6; s += gap, i++) {
          if (BRIDGES.some((bridge) => bridge.road === road && Math.abs(bridge.s - s) < bridge.length / 2 + 2)) continue;
          const { x, z } = road.path.beside(s, offset);
          // The inside of a sharp bend can be back on the asphalt
          if (onRoad(x, z, 0.7) || OPEN_GROUNDS.some((plot) => plotContains(plot, x, z))) continue;
          if (nearCrosswalk(x, z, 1) || nearTrafficSign(x, z) || hidesVillageShop(x, z) || hidesStand(x, z)) continue;
          plant(pickSpecies('avenue', i + (side > 0 ? 1 : 0)), x, z);
        }
      }
    }
  }

  const { lawn, promenade } = CORNICHE_STRIPS;
  for (let s = 0, i = 0; s < COAST.length; s += 15, i++) {
    if (!isClearLawn(s)) continue;
    const at = (inland: number): { x: number; z: number } => COAST.beside(s, -inland);
    const shade = at(lawn.offset + 6 - (i % 3) * 4);
    plant(pickSpecies('cornicheLawn', i), shade.x, shade.z);
    if (i % 2 === 0) {
      const palm = at(lawn.offset - 8);
      plant(pickSpecies('cornichePalms', i / 2), palm.x, palm.z);
    } else if (i % 4 === 1) {
      const shrub = at(lawn.offset + 10);
      plant('oleander', shrub.x, shrub.z);
    }
    if (i % 4 === 3) {
      const palm = at(promenade.offset - 2.6);
      plant(pickSpecies('promenade', i), palm.x, palm.z);
    }
  }
}
