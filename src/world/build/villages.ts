/** Kızkalesi and Çamlıyayla: every house of `world/villages.ts` with its outline on the map. */
import { villages } from '../../data/city';
import { hillHeightAt } from '../hills';
import { buildGrillRestaurant } from '../items/grillRestaurant';
import { buildQuoteSign } from '../items/quoteSign';
import { buildMountainHouse, buildSeasideHouse } from '../items/villageHouse';
import { VILLAGE_HOUSES } from '../villages';
import { buildHighland } from './highland';
import { buildHills } from './hills';
import { buildKizkalesiBeach } from './kizkalesiBeach';
import type { GroundPainter } from './ground';
import type { CityMaterials } from './materials';
import { placeTurned, type CityContext } from './place';

export function buildVillages(city: CityContext, ground: GroundPainter, materials: CityMaterials): void {
  buildHills(city, materials);
  buildHighland(city);
  for (const house of VILLAGE_HOUSES) {
    const { width, depth, look, named, mountain } = house;
    placeTurned(city, house, (local) => {
      if (named?.kind === 'restaurant') return buildGrillRestaurant(local, house);
      const { scene, colliders, buildings } = local;
      (mountain ? buildMountainHouse : buildSeasideHouse)(scene, house);
      const label = named?.name ?? (mountain ? 'yayla evi' : 'pansiyon');
      colliders.push({ minX: -width / 2, maxX: width / 2, minZ: -depth / 2, maxZ: depth / 2, label });
      if (named?.kind === 'shop') colliders.push({ minX: -width / 2 + 1.1, maxX: width / 2 - 2.9, minZ: depth / 2, maxZ: depth / 2 + 1.4, label: 'shop counter' });
      buildings.push({ x: 0, z: 0, width, depth, color: look.wall, label: named?.name });
    }, house.y).name = `village-house-${house.village}`;
  }
  for (const sign of villages.villages.flatMap(({ quoteSigns = [] }) => quoteSigns)) {
    const at = { x: sign.x, z: sign.z, rotY: (sign.rotDeg * Math.PI) / 180 };
    placeTurned(city, at, ({ scene, colliders }) => buildQuoteSign(scene, sign, colliders), hillHeightAt(sign.x, sign.z)).name = 'quote-sign';
  }
  buildKizkalesiBeach(city, ground, materials);
}
